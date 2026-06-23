package in.thebotcompany.sthcrm.ai.roleplay.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.provider.CustomerReply;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlaySessionRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Manages per-session conversation state: which topics have been answered (with extracted values),
 * which topics the AI has already asked, and current customer emotion/intent. State is serialised
 * as JSONB into the roleplay_sessions row so it survives server restarts and is never exposed to
 * the frontend.
 */
@Service
public class RolePlayConversationStateService {

  private static final Logger log =
      LoggerFactory.getLogger(RolePlayConversationStateService.class);

  private static final Pattern AMOUNT_PATTERN =
      Pattern.compile("(?:₹\\s*)?([0-9]+(?:\\.[0-9]+)?)\\s*(lakh|l\\b|crore|cr\\b|lac)");

  /** Maximum fingerprints to keep in recent history (prevents unbounded growth). */
  private static final int MAX_FINGERPRINTS = 8;

  private final ObjectMapper objectMapper;
  private final RolePlaySessionRepository sessionRepository;

  public RolePlayConversationStateService(
      ObjectMapper objectMapper, RolePlaySessionRepository sessionRepository) {
    this.objectMapper = objectMapper;
    this.sessionRepository = sessionRepository;
  }

  // ── ConversationState ─────────────────────────────────────────────────────────

  /**
   * Persisted conversation state. Matches the model from spec §4.
   *
   * <p>requirements maps topic keys (e.g. "CONFIGURATION") to the value the employee provided
   * (e.g. "2 BHK"), so the Gemini prompt can show concrete collected info rather than just topic
   * names.
   *
   * <p>recentQuestionFingerprints stores normalised slugs of recent AI questions so a
   * semantic/text-similarity guard can catch repeats even when the topic key differs.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public static class ConversationState {
    private Map<String, String> requirements = new LinkedHashMap<>();
    private List<String> answeredTopics = new ArrayList<>();
    private List<String> askedTopics = new ArrayList<>();
    private List<String> recentQuestionFingerprints = new ArrayList<>();
    private String activeObjection;
    private String customerEmotion = "CURIOUS";
    private String intentLevel = "MEDIUM";
    private int goalProgress = 0;

    public Map<String, String> getRequirements() { return requirements; }
    public void setRequirements(Map<String, String> v) { this.requirements = v; }

    public List<String> getAnsweredTopics() { return answeredTopics; }
    public void setAnsweredTopics(List<String> v) { this.answeredTopics = v; }

    public List<String> getAskedTopics() { return askedTopics; }
    public void setAskedTopics(List<String> v) { this.askedTopics = v; }

    public List<String> getRecentQuestionFingerprints() { return recentQuestionFingerprints; }
    public void setRecentQuestionFingerprints(List<String> v) { this.recentQuestionFingerprints = v; }

    public String getActiveObjection() { return activeObjection; }
    public void setActiveObjection(String v) { this.activeObjection = v; }

    public String getCustomerEmotion() { return customerEmotion; }
    public void setCustomerEmotion(String v) { this.customerEmotion = v; }

    public String getIntentLevel() { return intentLevel; }
    public void setIntentLevel(String v) { this.intentLevel = v; }

    public int getGoalProgress() { return goalProgress; }
    public void setGoalProgress(int v) { this.goalProgress = v; }
  }

  // ── State lifecycle ───────────────────────────────────────────────────────────

  public ConversationState loadState(RolePlaySession session) {
    String json = session.getConversationStateJson();
    if (json == null || json.isBlank()) return new ConversationState();
    try {
      return objectMapper.readValue(json, ConversationState.class);
    } catch (Exception ex) {
      log.warn(
          "Failed to parse conversation state for session {}, starting fresh: {}",
          session.getId(),
          ex.getMessage());
      return new ConversationState();
    }
  }

  /**
   * Pre-extraction: runs BEFORE the LLM call to mark topics as answered based on Java-side
   * keyword analysis of the employee's latest text. This ensures answeredTopics is always
   * accurate even when the LLM fails to include a topic in its structured response.
   *
   * <p>Only marks a topic as answered if:
   * 1. The AI actually asked about it (it's in askedTopics), AND
   * 2. The employee's text matches known value patterns for that topic.
   */
  public void preExtractFromEmployeeText(ConversationState state, String employeeText) {
    if (employeeText == null || employeeText.isBlank()) return;
    for (String topic : new ArrayList<>(state.getAskedTopics())) {
      if (state.getAnsweredTopics().contains(topic)) continue;
      String value = extractValue(topic, employeeText);
      if (value != null) {
        log.debug("Pre-extracted '{}' = '{}' from employee text", topic, value);
        state.getAnsweredTopics().add(topic);
        state.getRequirements().put(topic, value);
      }
    }
    state.setGoalProgress(state.getAnsweredTopics().size());
  }

  /**
   * Merges the CustomerReply's structured output back into the conversation state. Also extracts
   * a human-readable value from the employee's raw text (e.g. "2 BHK", "₹80 lakh") so the Gemini
   * prompt can show what was already collected.
   */
  public void updateState(ConversationState state, CustomerReply reply, String employeeText) {
    // Merge any additional answered topics reported by the LLM
    if (reply.answeredTopics() != null) {
      for (String topic : reply.answeredTopics()) {
        if (!state.getAnsweredTopics().contains(topic)) {
          state.getAnsweredTopics().add(topic);
          String value = extractValue(topic, employeeText);
          if (value != null) state.getRequirements().put(topic, value);
        }
      }
    }

    // Track the topic the AI is now asking about (only if not already in askedTopics)
    if (reply.followUpTopic() != null
        && !reply.followUpTopic().isBlank()
        && !state.getAskedTopics().contains(reply.followUpTopic())) {
      state.getAskedTopics().add(reply.followUpTopic());
    }

    // Track question fingerprint for text-similarity guard
    if (reply.questionFingerprint() != null && !reply.questionFingerprint().isBlank()) {
      List<String> fps = state.getRecentQuestionFingerprints();
      String fp = reply.questionFingerprint().toLowerCase(Locale.ROOT).trim();
      if (!fps.contains(fp)) {
        fps.add(fp);
        if (fps.size() > MAX_FINGERPRINTS) fps.remove(0);
      }
    }

    if (reply.customerEmotion() != null) state.setCustomerEmotion(reply.customerEmotion().name());
    if (reply.intentLevel() != null) state.setIntentLevel(reply.intentLevel().name());
    if (reply.objectionType() != null && !"NONE".equals(reply.objectionType().name())) {
      state.setActiveObjection(reply.objectionType().name());
    }
    state.setGoalProgress(state.getAnsweredTopics().size());
  }

  public void saveState(RolePlaySession session, ConversationState state) {
    try {
      session.setConversationStateJson(objectMapper.writeValueAsString(state));
      sessionRepository.save(session);
    } catch (Exception ex) {
      log.warn(
          "Failed to persist conversation state for session {}: {}",
          session.getId(),
          ex.getMessage());
    }
  }

  // ── Requirement value extraction ──────────────────────────────────────────────

  /** Extracts a short human-readable value from the employee's reply text for a given topic. */
  String extractValue(String topic, String text) {
    if (text == null || text.isBlank()) return null;
    String lower = text.toLowerCase(Locale.ROOT);
    return switch (topic) {
      case "CONFIGURATION" -> {
        if (lower.contains("4 bhk")) yield "4 BHK";
        if (lower.contains("3 bhk")) yield "3 BHK";
        if (lower.contains("2 bhk")) yield "2 BHK";
        if (lower.contains("1 bhk")) yield "1 BHK";
        if (lower.contains("penthouse")) yield "Penthouse";
        if (lower.contains("villa")) yield "Villa";
        if (lower.contains("studio")) yield "Studio";
        if (lower.contains("apartment") || lower.contains("flat")) yield "Apartment";
        yield null;
      }
      case "BUDGET" -> {
        Matcher m = AMOUNT_PATTERN.matcher(lower);
        if (m.find()) yield "₹" + m.group(1) + " " + m.group(2);
        yield null;
      }
      case "TIMELINE" -> {
        if (lower.contains("immediate") || lower.contains("asap") || lower.contains("right away"))
          yield "Immediate";
        if (lower.contains("3 month") || lower.contains("three month")) yield "3 months";
        if (lower.contains("6 month") || lower.contains("six month")) yield "6 months";
        if (lower.contains("1 year") || lower.contains("one year")) yield "1 year";
        if (lower.contains("2 year") || lower.contains("two year")) yield "2 years";
        if (lower.contains("month")) yield "Few months";
        if (lower.contains("soon")) yield "Soon";
        yield null;
      }
      case "PURCHASE_PURPOSE" -> {
        if (lower.contains("invest")) yield "Investment";
        if (lower.contains("rental") || lower.contains("rent out") || lower.contains("to rent"))
          yield "Rental";
        // Own-residence phrases — covers "my own residence", "own use", "self use", "to stay",
        // "to live", "for myself", "primary home", "self-occupied", etc.
        if (lower.contains("own use")
            || lower.contains("self use")
            || lower.contains("self-use")
            || lower.contains("self occupied")
            || lower.contains("self-occupied")
            || lower.contains("to stay")
            || lower.contains("to live")
            || lower.contains("end use")
            || lower.contains("personal use")
            || lower.contains("own residence")
            || lower.contains("my residence")
            || lower.contains("reside")
            || lower.contains("primary home")
            || lower.contains("first home")
            || lower.contains("for myself")
            || lower.contains("for my family")
            || lower.contains("for our family")
            || lower.contains("for us to live")
            || lower.contains("to stay in")
            || lower.contains("to move in")
            || lower.contains("my own")) yield "Own use";
        yield null;
      }
      case "FINANCING" -> {
        if (lower.contains("cash")
            || lower.contains("full payment")
            || lower.contains("outright")) yield "Cash";
        if (lower.contains("loan")
            || lower.contains("emi")
            || lower.contains("mortgage")
            || lower.contains("home loan")) yield "Home loan";
        yield null;
      }
      case "DECISION_MAKER" -> {
        if (lower.contains("alone")
            || lower.contains("myself")
            || lower.contains("just me")
            || lower.contains("on my own")) yield "Self";
        if (lower.contains("spouse")
            || lower.contains("wife")
            || lower.contains("husband")) yield "With spouse";
        if (lower.contains("family")
            || lower.contains("parents")
            || lower.contains("children")) yield "With family";
        yield null;
      }
      case "SITE_VISIT" -> {
        if (lower.contains("saturday")) yield "Saturday";
        if (lower.contains("sunday")) yield "Sunday";
        if (lower.contains("weekend")) yield "Weekend";
        if (lower.contains("monday")
            || lower.contains("tuesday")
            || lower.contains("wednesday")
            || lower.contains("thursday")
            || lower.contains("friday")) yield "Weekday";
        if (lower.contains("visit") || lower.contains("come by")) yield "Interested";
        yield null;
      }
      default -> null;
    };
  }
}
