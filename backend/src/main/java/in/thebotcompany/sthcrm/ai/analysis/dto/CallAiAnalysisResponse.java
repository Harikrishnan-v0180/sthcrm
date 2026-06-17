package in.thebotcompany.sthcrm.ai.analysis.dto;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.analysis.entity.CallAiAnalysis;
import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import in.thebotcompany.sthcrm.ai.analysis.entity.LlmProvider;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CallAiAnalysisResponse(
    UUID id,
    UUID callLogId,
    UUID transcriptId,
    String summaryText,
    CustomerIntent customerIntent,
    List<String> keyQuestions,
    List<String> keyObjections,
    List<String> agreedNextSteps,
    String suggestedDisposition,
    String suggestedNextAction,
    Integer qualityScore,
    String qualityBreakdownJson,
    LlmProvider llmProvider,
    String llmModel,
    Integer llmCostPaise,
    UUID editedByUserId,
    Instant editedAt,
    Instant createdAt) {

  private static final ObjectMapper MAPPER = new ObjectMapper();

  public static CallAiAnalysisResponse fromEntity(CallAiAnalysis a) {
    return new CallAiAnalysisResponse(
        a.getId(),
        a.getCallLogId(),
        a.getTranscriptId(),
        a.getSummaryText(),
        a.getCustomerIntent(),
        parseJsonList(a.getKeyQuestionsJson()),
        parseJsonList(a.getKeyObjectionsJson()),
        parseJsonList(a.getAgreedNextStepsJson()),
        a.getSuggestedDisposition(),
        a.getSuggestedNextAction(),
        a.getQualityScore(),
        a.getQualityBreakdownJson(),
        a.getLlmProvider(),
        a.getLlmModel(),
        a.getLlmCostPaise(),
        a.getEditedByUserId(),
        a.getEditedAt(),
        a.getCreatedAt());
  }

  private static List<String> parseJsonList(String json) {
    if (json == null || json.isBlank()) {
      return List.of();
    }
    try {
      return MAPPER.readValue(json, new TypeReference<List<String>>() {});
    } catch (Exception e) {
      return List.of();
    }
  }
}
