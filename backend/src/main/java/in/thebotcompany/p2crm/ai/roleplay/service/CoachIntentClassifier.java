package in.thebotcompany.p2crm.ai.roleplay.service;

import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Deterministic (non-LLM) classifier for employee messages inside a coach debrief.
 *
 * <p>This runs BEFORE every Gemini call so the prompt can carry an explicit
 * {@code EMPLOYEE INTENT} section, preventing the LLM from continuing the
 * generic stage flow when the employee is actually asking a direct question
 * about a specific score category.
 */
@Component
public class CoachIntentClassifier {

  public enum Intent {
    ASK_CATEGORY_SCORE,
    ASK_OVERALL_SCORE,
    ASK_WHY_SCORE_LOW,
    ASK_WHAT_WENT_WELL,
    ASK_HOW_TO_IMPROVE,
    EMPLOYEE_REFLECTION,
    REQUEST_EXAMPLE,
    REQUEST_RETRY,
    DISAGREE_WITH_SCORE,
    READY_TO_CONTINUE,
    READY_TO_COMPLETE,
    UNRELATED
  }

  public record Classification(
      Intent intent,
      /** Resolved EvaluationCategory.name() or null when no category was mentioned. */
      String requestedCategory
  ) {}

  // Ordered: longer/more-specific aliases first to avoid greedy substring mismatches.
  private static final Map<String, String> CATEGORY_ALIASES = new LinkedHashMap<>();

  static {
    // CLOSING_AND_NEXT_ACTION
    CATEGORY_ALIASES.put("closing and next action", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("closing_and_next_action", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("closingandnextaction", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("next action", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("site-visit closing", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("site visit", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("follow-up", "CLOSING_AND_NEXT_ACTION");
    CATEGORY_ALIASES.put("closing", "CLOSING_AND_NEXT_ACTION");

    // PROJECT_KNOWLEDGE
    CATEGORY_ALIASES.put("project knowledge", "PROJECT_KNOWLEDGE");
    CATEGORY_ALIASES.put("project_knowledge", "PROJECT_KNOWLEDGE");
    CATEGORY_ALIASES.put("product knowledge", "PROJECT_KNOWLEDGE");
    CATEGORY_ALIASES.put("knowledge about", "PROJECT_KNOWLEDGE");

    // OBJECTION_HANDLING
    CATEGORY_ALIASES.put("objection handling", "OBJECTION_HANDLING");
    CATEGORY_ALIASES.put("objection_handling", "OBJECTION_HANDLING");
    CATEGORY_ALIASES.put("handling objection", "OBJECTION_HANDLING");
    CATEGORY_ALIASES.put("objection", "OBJECTION_HANDLING");

    // LEAD_QUALIFICATION
    CATEGORY_ALIASES.put("lead qualification", "LEAD_QUALIFICATION");
    CATEGORY_ALIASES.put("lead_qualification", "LEAD_QUALIFICATION");
    CATEGORY_ALIASES.put("qualification", "LEAD_QUALIFICATION");

    // OPENING_AND_PROFESSIONALISM
    CATEGORY_ALIASES.put("opening and professionalism", "OPENING_AND_PROFESSIONALISM");
    CATEGORY_ALIASES.put("opening_and_professionalism", "OPENING_AND_PROFESSIONALISM");
    CATEGORY_ALIASES.put("professionalism", "OPENING_AND_PROFESSIONALISM");
    CATEGORY_ALIASES.put("opening", "OPENING_AND_PROFESSIONALISM");

    // ACTIVE_LISTENING
    CATEGORY_ALIASES.put("active listening", "ACTIVE_LISTENING");
    CATEGORY_ALIASES.put("active_listening", "ACTIVE_LISTENING");
    CATEGORY_ALIASES.put("listening", "ACTIVE_LISTENING");

    // COMPLIANCE_AND_ACCURACY
    CATEGORY_ALIASES.put("compliance and accuracy", "COMPLIANCE_AND_ACCURACY");
    CATEGORY_ALIASES.put("compliance_and_accuracy", "COMPLIANCE_AND_ACCURACY");
    CATEGORY_ALIASES.put("compliance", "COMPLIANCE_AND_ACCURACY");
    CATEGORY_ALIASES.put("accuracy", "COMPLIANCE_AND_ACCURACY");

    // COMMUNICATION_CLARITY
    CATEGORY_ALIASES.put("communication clarity", "COMMUNICATION_CLARITY");
    CATEGORY_ALIASES.put("communication_clarity", "COMMUNICATION_CLARITY");
    CATEGORY_ALIASES.put("communication", "COMMUNICATION_CLARITY");
    CATEGORY_ALIASES.put("clarity", "COMMUNICATION_CLARITY");
  }

  /**
   * Classifies a single employee message.
   *
   * @param message          raw employee text (may contain a category name from the UI button)
   * @param hintCategory     structured category from the frontend request body (already an
   *                         EvaluationCategory.name() string when set by the UI), or null
   */
  public Classification classify(String message, String hintCategory) {
    if (message == null || message.isBlank()) {
      return new Classification(Intent.UNRELATED, hintCategory);
    }

    // Hint from the request body overrides text-derived category.
    String resolvedCategory = hintCategory != null ? normaliseCategory(hintCategory) : null;
    if (resolvedCategory == null) {
      resolvedCategory = detectCategory(message);
    }

    String lower = normalise(message);

    // --- Score/explanation requests ---
    if (containsAny(lower,
        "explain my score", "explain my", "what is my score", "what was my score",
        "score for", "score on", "score in", "how did i score", "how did i do",
        "tell me about my score", "my score for")) {
      if (resolvedCategory != null) return new Classification(Intent.ASK_CATEGORY_SCORE, resolvedCategory);
      return new Classification(Intent.ASK_OVERALL_SCORE, null);
    }

    // Direct category mention without "explain" still means they want an explanation.
    if (resolvedCategory != null && hintCategory != null) {
      // When the hint came from a UI button press, treat it as ASK_CATEGORY_SCORE.
      return new Classification(Intent.ASK_CATEGORY_SCORE, resolvedCategory);
    }

    // --- Well/improvement questions ---
    if (containsAny(lower, "what did i do well", "what went well", "my strength", "i did well")) {
      return new Classification(Intent.ASK_WHAT_WENT_WELL, resolvedCategory);
    }
    if (containsAny(lower, "how to improve", "how can i improve", "how should i improve",
        "what should i improve", "what do i need to improve", "how do i get better")) {
      return new Classification(Intent.ASK_HOW_TO_IMPROVE, resolvedCategory);
    }

    // --- Retry requests ---
    if (containsAny(lower, "retry", "try again", "let me try", "i want to try",
        "can i try", "let me practice", "i'll try", "i will try", "practice again")) {
      return new Classification(Intent.REQUEST_RETRY, null);
    }

    // --- Disagreement ---
    if (containsAny(lower, "i disagree", "that is wrong", "not fair", "unfair",
        "incorrect score", "wrong score", "i don't think that's right")) {
      return new Classification(Intent.DISAGREE_WITH_SCORE, resolvedCategory);
    }

    // --- Ready signals ---
    if (containsAny(lower, "i'm ready", "i am ready", "ready to continue", "next", "continue", "move on")) {
      return new Classification(Intent.READY_TO_CONTINUE, null);
    }
    if (containsAny(lower, "complete", "finish", "done", "all done", "wrap up")) {
      return new Classification(Intent.READY_TO_COMPLETE, null);
    }

    // Default: employee is reflecting or explaining their decision.
    return new Classification(Intent.EMPLOYEE_REFLECTION, resolvedCategory);
  }

  /** Detects a category name from the raw message text (checks enum names then aliases). */
  public String detectCategory(String message) {
    if (message == null) return null;

    // Exact enum name match (e.g. "PROJECT_KNOWLEDGE" sent from UI).
    for (EvaluationCategory cat : EvaluationCategory.values()) {
      if (message.contains(cat.name())) return cat.name();
    }

    // Alias match on normalised lower-case text.
    String lower = normalise(message);
    for (Map.Entry<String, String> entry : CATEGORY_ALIASES.entrySet()) {
      if (lower.contains(entry.getKey())) return entry.getValue();
    }
    return null;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  /** Normalise a category hint that may arrive as enum name or display name. */
  private static String normaliseCategory(String raw) {
    if (raw == null) return null;
    String upper = raw.trim().toUpperCase().replace(' ', '_').replace('-', '_');
    try {
      EvaluationCategory.valueOf(upper);
      return upper;
    } catch (IllegalArgumentException e) {
      // Try alias map on normalised lower
      String lower = normalise(raw);
      for (Map.Entry<String, String> entry : CATEGORY_ALIASES.entrySet()) {
        if (lower.contains(entry.getKey())) return entry.getValue();
      }
      return null;
    }
  }

  private static boolean containsAny(String lower, String... patterns) {
    for (String p : patterns) {
      if (lower.contains(p)) return true;
    }
    return false;
  }

  private static String normalise(String s) {
    return s.toLowerCase()
        .replaceAll("[^a-z0-9 _]", " ")
        .replaceAll(" +", " ")
        .trim();
  }
}
