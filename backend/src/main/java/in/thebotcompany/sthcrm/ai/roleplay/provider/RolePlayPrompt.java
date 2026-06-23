package in.thebotcompany.sthcrm.ai.roleplay.provider;

import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayDifficulty;
import java.util.List;
import java.util.Map;

public record RolePlayPrompt(
    String projectName,
    String projectKnowledge,
    String scenarioName,
    String scenarioDescription,
    String personaName,
    String personaDescription,
    String personaTraits,
    RolePlayDifficulty difficulty,
    String languageCode,
    String employeeText,
    CustomerEmotion currentEmotion,
    IntentLevel currentIntentLevel,
    ObjectionType currentObjection,
    List<ConversationTurn> history,
    boolean isOpeningTurn,

    // Conversation state fields
    List<String> answeredTopics,  // topics already confirmed as answered by the employee
    List<String> askedTopics,     // topics the AI has already raised (to avoid exact repeats)
    Map<String, String> requirements, // topic key → extracted value (e.g. "CONFIGURATION" → "2 BHK")

    // Scenario configuration (from scenario config_json)
    List<String> primaryTopics,   // topics the scenario focuses on (must be resolved)
    List<String> secondaryTopics, // supporting qualification topics
    String scenarioObjective,     // authoritative objective sentence for this scenario
    Map<String, String> fallbackQuestions, // topic → deterministic fallback question text

    // Repetition guard
    List<String> recentQuestionFingerprints // recent normalised question slugs
) {

  public record ConversationTurn(String speaker, String text) {}
}
