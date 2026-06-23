package in.thebotcompany.sthcrm.ai.roleplay.provider;

import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import java.util.List;

public record CustomerReply(
    String spokenReply,
    CustomerEmotion customerEmotion,
    IntentLevel intentLevel,
    ObjectionType objectionType,
    boolean goalAchieved,
    boolean shouldEnd,
    String endReason,
    String detectedLanguage,

    // Structured conversation-state fields from spec §9
    String replyType,             // FOLLOW_UP_QUESTION | CLARIFICATION | OBJECTION | etc.
    String followUpTopic,         // e.g. BUDGET | TIMELINE | DECISION_MAKER | null
    List<String> answeredTopics,  // topics the employee answered in their latest reply
    List<String> missingTopics,   // topics still not covered

    // Normalised slug for text-similarity repeated-question guard (spec §9)
    // e.g. "purchase-purpose-own-use-or-investment"
    String questionFingerprint
) {}
