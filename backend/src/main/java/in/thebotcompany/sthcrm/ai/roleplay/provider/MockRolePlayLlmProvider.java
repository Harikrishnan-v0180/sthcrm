package in.thebotcompany.sthcrm.ai.roleplay.provider;

import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Context-aware mock LLM provider. Uses the conversation state (answeredTopics) to select
 * the next unanswered qualification topic rather than keyword matching or fixed stage progression.
 * This produces realistic follow-up question sequences without a real Gemini API key.
 */
@Component
@ConditionalOnProperty(name = "app.ai.llm.provider", havingValue = "mock", matchIfMissing = true)
public class MockRolePlayLlmProvider implements RolePlayLlmProvider {

  private static final Logger log = LoggerFactory.getLogger(MockRolePlayLlmProvider.class);

  // Ordered qualification topics. DECISION_MAKER appears before PURCHASE_PURPOSE because knowing
  // who makes the decision is more actionable than purchase purpose at this stage (spec §19, §20).
  private static final List<String> QUALIFICATION_ORDER = List.of(
      "CONFIGURATION", "BUDGET", "TIMELINE",
      "DECISION_MAKER", "PURCHASE_PURPOSE", "FINANCING", "SITE_VISIT"
  );

  @Override
  public CustomerReply generateReply(RolePlayPrompt prompt) {
    log.info("[MOCK] Generating reply for scenario: {} lang: {}", prompt.scenarioName(), prompt.languageCode());
    String lang = prompt.languageCode() != null ? prompt.languageCode() : "en-IN";
    String employeeText = prompt.employeeText() != null
        ? prompt.employeeText().toLowerCase(Locale.ROOT) : "";

    // Determine which topics have been answered
    List<String> answered = prompt.answeredTopics() != null ? prompt.answeredTopics() : List.of();
    List<String> asked = prompt.askedTopics() != null ? prompt.askedTopics() : List.of();

    // Infer what the employee's latest reply answered (simple keyword analysis)
    List<String> justAnswered = inferAnsweredTopics(employeeText, answered);

    // Combined answered = what we knew + what was just answered
    java.util.List<String> allAnswered = new java.util.ArrayList<>(answered);
    for (String t : justAnswered) {
      if (!allAnswered.contains(t)) allAnswered.add(t);
    }

    // Find the next topic in qualification order that hasn't been answered
    String nextTopic = pickNextTopic(allAnswered, asked, employeeText);

    // Check for active objection cues
    ObjectionType objection = inferObjection(employeeText);
    CustomerEmotion emotion = inferEmotion(employeeText, allAnswered.size());
    IntentLevel intent = inferIntent(allAnswered.size());

    // Generate a context-aware reply
    String reply;
    if (!lang.startsWith("en")) {
      reply = localizedReply(lang, nextTopic, employeeText, allAnswered.size());
    } else if (objection != ObjectionType.NONE) {
      reply = objectionFollowUp(objection, employeeText);
    } else {
      reply = englishFollowUp(nextTopic, employeeText, allAnswered.size());
    }

    boolean shouldEnd = allAnswered.size() >= 6 && nextTopic == null;

    return new CustomerReply(
        reply, emotion, intent, objection,
        shouldEnd, shouldEnd, shouldEnd ? "All key topics covered" : null, lang,
        "FOLLOW_UP_QUESTION", nextTopic,
        justAnswered, remainingTopics(allAnswered), null);
  }

  @Override
  public CustomerReply generateEvaluationOpening(RolePlayPrompt prompt) {
    String lang = prompt.languageCode() != null ? prompt.languageCode() : "en-IN";
    String scenarioLower = prompt.scenarioName() != null
        ? prompt.scenarioName().toLowerCase(Locale.ROOT) : "";
    String opening;

    if (!lang.startsWith("en")) {
      opening = localizedOpening(lang);
    } else if (scenarioLower.contains("budget") || scenarioLower.contains("price")) {
      opening = "Hello, I came across your advertisement. I'm interested but I'd like to understand "
          + "the complete pricing first — including registration and other charges.";
    } else if (scenarioLower.contains("site visit") || scenarioLower.contains("visit")) {
      opening = "Good morning! I'd like to arrange a site visit. "
          + "Could you tell me what to bring and what I should focus on during the visit?";
    } else if (scenarioLower.contains("enquiry") || scenarioLower.contains("initial")) {
      opening = "Good morning! I came across your project online and I'm curious. "
          + "To start — what configurations are currently available, and what is the starting price?";
    } else {
      opening = "Hello! I'm considering buying a property and your project caught my attention. "
          + "Could you tell me — what type of configurations do you have available?";
    }

    return new CustomerReply(
        opening, CustomerEmotion.CURIOUS, IntentLevel.MEDIUM, ObjectionType.NONE,
        false, false, null, lang,
        "FOLLOW_UP_QUESTION", "CONFIGURATION", List.of(), List.of(), null);
  }

  // ── Context inference ─────────────────────────────────────────────────────────

  private List<String> inferAnsweredTopics(String text, List<String> alreadyAnswered) {
    java.util.List<String> inferred = new java.util.ArrayList<>();
    if (!alreadyAnswered.contains("CONFIGURATION")
        && containsAny(text, "bhk", "1 bhk", "2 bhk", "3 bhk", "apartment", "flat",
            "villa", "studio", "configuration", "type of home", "unit type")) {
      inferred.add("CONFIGURATION");
    }
    if (!alreadyAnswered.contains("BUDGET")
        && containsAny(text, "lakh", "crore", "budget", "afford", "price range",
            "₹", "80 lakh", "90 lakh", "1 crore", "spending")) {
      inferred.add("BUDGET");
    }
    if (!alreadyAnswered.contains("TIMELINE")
        && containsAny(text, "month", "year", "timeline", "when", "quarter",
            "immediate", "soon", "planning to buy", "within", "three months")) {
      inferred.add("TIMELINE");
    }
    if (!alreadyAnswered.contains("PURCHASE_PURPOSE")
        && containsAny(text, "self use", "own use", "investment", "rental", "end use",
            "family", "purpose", "personal", "to stay", "to live")) {
      inferred.add("PURCHASE_PURPOSE");
    }
    if (!alreadyAnswered.contains("FINANCING")
        && containsAny(text, "loan", "finance", "cash", "mortgage", "emi",
            "bank", "self-funded", "home loan")) {
      inferred.add("FINANCING");
    }
    if (!alreadyAnswered.contains("DECISION_MAKER")
        && containsAny(text, "spouse", "wife", "husband", "family", "partner",
            "parents", "alone", "myself", "decision", "together")) {
      inferred.add("DECISION_MAKER");
    }
    if (!alreadyAnswered.contains("SITE_VISIT")
        && containsAny(text, "visit", "come", "saturday", "sunday", "weekend",
            "appointment", "show me", "tour", "see the property")) {
      inferred.add("SITE_VISIT");
    }
    return inferred;
  }

  private String pickNextTopic(List<String> allAnswered, List<String> asked, String employeeText) {
    // Special: if incomplete answer cue detected, return null to signal clarification needed
    if (containsAny(employeeText, "soon", "later", "sometime", "maybe", "not sure", "will let you know")) {
      return null; // triggers clarification response
    }
    for (String topic : QUALIFICATION_ORDER) {
      if (!allAnswered.contains(topic)) return topic;
    }
    return null; // all covered — conversation can wrap up
  }

  private List<String> remainingTopics(List<String> answered) {
    return QUALIFICATION_ORDER.stream()
        .filter(t -> !answered.contains(t))
        .toList();
  }

  private ObjectionType inferObjection(String text) {
    if (containsAny(text, "too expensive", "high price", "costly", "above budget", "cannot afford")) {
      return ObjectionType.PRICE;
    }
    if (containsAny(text, "far", "distance", "connectivity", "commute", "location")) {
      return ObjectionType.LOCATION;
    }
    if (containsAny(text, "delay", "possession late", "not on time")) {
      return ObjectionType.POSSESSION_DELAY;
    }
    if (containsAny(text, "other project", "competitor", "another builder")) {
      return ObjectionType.COMPETITOR;
    }
    return ObjectionType.NONE;
  }

  private CustomerEmotion inferEmotion(String text, int answeredCount) {
    if (containsAny(text, "excellent", "perfect", "love it", "wonderful")) return CustomerEmotion.EXCITED;
    if (containsAny(text, "sounds good", "interesting", "like it")) return CustomerEmotion.INTERESTED;
    if (containsAny(text, "expensive", "concern", "worried", "hesitant")) return CustomerEmotion.HESITANT;
    if (containsAny(text, "prove it", "not sure", "sceptical", "doubt")) return CustomerEmotion.SKEPTICAL;
    if (answeredCount >= 5) return CustomerEmotion.INTERESTED;
    if (answeredCount >= 3) return CustomerEmotion.CURIOUS;
    return CustomerEmotion.NEUTRAL;
  }

  private IntentLevel inferIntent(int answeredCount) {
    if (answeredCount >= 6) return IntentLevel.VERY_HIGH;
    if (answeredCount >= 4) return IntentLevel.HIGH;
    if (answeredCount >= 2) return IntentLevel.MEDIUM;
    return IntentLevel.MEDIUM;
  }

  // ── English reply generation ───────────────────────────────────────────────────

  private String englishFollowUp(String nextTopic, String employeeText, int answeredCount) {
    // If employee gave a vague answer, clarify before moving on
    if (containsAny(employeeText, "soon", "sometime", "later", "maybe", "will see")) {
      return "I appreciate that. Could you give me a more specific timeframe? "
          + "That would help me understand if this project suits my schedule.";
    }

    if (nextTopic == null) {
      // All covered — push toward next action
      return "That answers my main questions. I'm quite interested. "
          + "Could we schedule a site visit so I can see the project in person?";
    }

    return switch (nextTopic) {
      case "CONFIGURATION" ->
          "Understood. To start — what type of property are you offering? "
              + "I'm particularly interested in a 2 or 3 BHK apartment.";
      case "BUDGET" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "What is the price range for the available units, including all charges?");
      case "TIMELINE" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "I'm working to a specific schedule — when are you planning to purchase, "
                  + "and is the project ready to move in or still under construction?");
      case "PURCHASE_PURPOSE" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "Is this for your own residence, or are you looking at it as an investment?");
      case "FINANCING" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "Would you be financing through a home loan, or is this a cash purchase?");
      case "DECISION_MAKER" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "Will you be making this decision yourself, or should another family member be involved?");
      case "SITE_VISIT" ->
          acknowledgeAndAsk(employeeText, answeredCount,
              "I'd like to see the project. Would you both be available for a site visit this weekend?");
      default ->
          "Thank you for that information. Could you also tell me about the payment plan options?";
    };
  }

  private String objectionFollowUp(ObjectionType objection, String text) {
    return switch (objection) {
      case PRICE, BUDGET ->
          "I understand the price is a concern. What value does this project offer compared "
              + "to lower-priced options in the same area?";
      case LOCATION ->
          "The location matters a lot. How long would the daily commute take during peak hours, "
              + "and are there good schools nearby?";
      case POSSESSION_DELAY ->
          "I hear your concern about delays. What guarantee is there if possession is delayed? "
              + "Is there a penalty clause in the agreement?";
      case COMPETITOR ->
          "That's fair — you should compare options. What does your project offer that the "
              + "competition doesn't, in terms of price, amenities, and builder reputation?";
      default ->
          "I appreciate the explanation. Could you clarify that a little more?";
    };
  }

  private String acknowledgeAndAsk(String employeeText, int answeredCount, String question) {
    // Pick a varied acknowledgement phrase based on how many topics have been answered
    String ack = switch (answeredCount % 4) {
      case 0 -> "Thank you for explaining that.";
      case 1 -> "That's helpful to know.";
      case 2 -> "Understood.";
      default -> "Good to have that clarity.";
    };
    return ack + " " + question;
  }

  // ── Multilingual replies ──────────────────────────────────────────────────────

  private String localizedOpening(String lang) {
    if (lang.startsWith("hi")) {
      return "नमस्ते, मैंने आपके प्रोजेक्ट के बारे में ऑनलाइन देखा। "
          + "शुरुआत के लिए — आपके पास कौन सी कॉन्फ़िगरेशन उपलब्ध हैं?";
    }
    if (lang.startsWith("ta")) {
      return "வணக்கம், நான் உங்கள் திட்டத்தை ஆன்லைனில் பார்த்தேன். "
          + "முதலில் — என்ன வகையான வீட்டு அமைப்புகள் கிடைக்கின்றன?";
    }
    if (lang.startsWith("te")) {
      return "నమస్కారం, నేను మీ ప్రాజెక్ట్ ఆన్‌లైన్‌లో చూశాను. "
          + "మొదలుగా — ఏ రకమైన కాన్ఫిగరేషన్లు అందుబాటులో ఉన్నాయి?";
    }
    return "Hello! What type of home configurations do you have available?";
  }

  private String localizedReply(String lang, String nextTopic, String text, int answeredCount) {
    if (lang.startsWith("hi")) return hindiReply(nextTopic, text, answeredCount);
    if (lang.startsWith("ta")) return tamilReply(nextTopic, text, answeredCount);
    if (lang.startsWith("te")) return teluguReply(nextTopic, text, answeredCount);
    return englishFollowUp(nextTopic, text, answeredCount);
  }

  private String hindiReply(String nextTopic, String text, int count) {
    if (nextTopic == null) return "बहुत अच्छा। क्या हम इस शनिवार को साइट विज़िट कर सकते हैं?";
    return switch (nextTopic) {
      case "CONFIGURATION" -> "जी, शुरुआत के लिए — आपके पास 2 BHK और 3 BHK दोनों उपलब्ध हैं?";
      case "BUDGET" -> "समझ गया। इस 2 BHK की कुल कीमत क्या होगी, सभी चार्ज मिलाकर?";
      case "TIMELINE" -> "ठीक है। आप कब खरीदने की सोच रहे हैं? क्या 3 महीने में संभव है?";
      case "PURCHASE_PURPOSE" -> "अच्छा। यह खरीद अपने रहने के लिए है या निवेश के लिए?";
      case "FINANCING" -> "समझा। क्या आप होम लोन लेंगे या नकद भुगतान करेंगे?";
      case "DECISION_MAKER" -> "यह निर्णय आप अकेले लेंगे या परिवार के साथ?";
      case "SITE_VISIT" -> "बहुत अच्छा। क्या आप इस शनिवार साइट देखने आ सकते हैं?";
      default -> "समझ गया। क्या आप भुगतान योजना के बारे में और बता सकते हैं?";
    };
  }

  private String tamilReply(String nextTopic, String text, int count) {
    if (nextTopic == null) return "நன்றி. இந்த சனிக்கிழமை தளத்தை பார்க்க முடியுமா?";
    return switch (nextTopic) {
      case "CONFIGURATION" -> "சரி, முதலில் — 2 BHK மற்றும் 3 BHK இரண்டும் கிடைக்குமா?";
      case "BUDGET" -> "புரிந்தது. இந்த 2 BHK-க்கு மொத்த விலை எவ்வளவு?";
      case "TIMELINE" -> "சரி. நீங்கள் எப்போது வாங்க திட்டமிட்டுள்ளீர்கள்?";
      case "PURCHASE_PURPOSE" -> "நல்லது. இது சொந்தமாக குடியிருக்கவா அல்லது முதலீட்டிற்காகவா?";
      case "FINANCING" -> "புரிந்தது. நீங்கள் வீட்டுக் கடன் வாங்குவீர்களா அல்லது நேரடி பணம் செலுத்துவீர்களா?";
      case "DECISION_MAKER" -> "இந்த முடிவை நீங்கள் மட்டும் எடுப்பீர்களா அல்லது குடும்பத்தினரும் சேர்ந்திருப்பார்களா?";
      case "SITE_VISIT" -> "மிகவும் நல்லது. இந்த சனிக்கிழமை தளத்தை பார்க்க வர முடியுமா?";
      default -> "புரிந்தது. தவணை திட்டத்தைப் பற்றி மேலும் சொல்லுங்கள்.";
    };
  }

  private String teluguReply(String nextTopic, String text, int count) {
    if (nextTopic == null) return "ధన్యవాదాలు. ఈ శనివారం site visit చేయవచ్చా?";
    return switch (nextTopic) {
      case "CONFIGURATION" -> "సరే, మొదటగా — 2 BHK మరియు 3 BHK రెండూ అందుబాటులో ఉన్నాయా?";
      case "BUDGET" -> "అర్థమైంది. ఈ 2 BHK మొత్తం ధర ఎంత?";
      case "TIMELINE" -> "సరే. మీరు ఎప్పుడు కొనాలని అనుకుంటున్నారు?";
      case "PURCHASE_PURPOSE" -> "మంచిది. ఇది స్వంత నివాసానికా లేదా పెట్టుబడికా?";
      case "FINANCING" -> "అర్థమైంది. మీరు home loan తీసుకుంటారా లేదా నేరుగా చెల్లిస్తారా?";
      case "DECISION_MAKER" -> "ఈ నిర్ణయం మీరు ఒంటరిగా తీసుకుంటారా లేదా కుటుంబ సభ్యులు కూడా పాల్గొంటారా?";
      case "SITE_VISIT" -> "చాలా బాగుంది. ఈ శనివారం site visit చేయవచ్చా?";
      default -> "అర్థమైంది. payment plan గురించి మరింత చెప్పండి.";
    };
  }

  // ── Utilities ─────────────────────────────────────────────────────────────────

  private boolean containsAny(String text, String... keywords) {
    if (text == null) return false;
    String lower = text.toLowerCase(Locale.ROOT);
    for (String kw : keywords) {
      if (lower.contains(kw)) return true;
    }
    return false;
  }
}
