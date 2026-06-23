package in.thebotcompany.sthcrm.ai.roleplay.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.PerformanceBand;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvaluation;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public record EvaluationResponse(
    UUID id,
    UUID sessionId,
    /** Null for FAILED evaluations. */
    Integer overallScore,
    Integer rubricScore,
    PerformanceBand performanceBand,
    String overallSummary,
    String primaryStrength,
    String primaryImprovement,
    String complianceStatus,
    /** Non-null for FAILED evaluations. */
    String failureCode,
    List<String> strengths,
    List<String> improvementAreas,
    List<CategoryScoreResponse> categoryScores,
    List<ComplianceWarningResponse> complianceWarnings,
    List<RecommendedResponseItem> recommendedResponses,
    JsonNode qualificationAnalysis,
    JsonNode objectionAnalysis,
    JsonNode nextPracticeRecommendation,
    Instant createdAt) {

  private static final Logger log = LoggerFactory.getLogger(EvaluationResponse.class);
  private static final ObjectMapper MAPPER = new ObjectMapper();

  public static EvaluationResponse fromEntity(
      RolePlayEvaluation e,
      List<CategoryScoreResponse> scores,
      List<ComplianceWarningResponse> warnings,
      List<RecommendedResponseItem> recs) {
    return new EvaluationResponse(
        e.getId(),
        e.getSessionId(),
        e.getOverallScore(),
        e.getRubricScore(),
        e.getPerformanceBand(),
        e.getOverallSummary(),
        e.getPrimaryStrength(),
        e.getPrimaryImprovement(),
        e.getComplianceStatus(),
        e.getFailureCode(),
        parseList(e.getStrengthsJson()),
        parseList(e.getImprovementsJson()),
        scores != null ? scores : List.of(),
        warnings != null ? warnings : List.of(),
        recs != null ? recs : List.of(),
        parseJson(e.getQualificationAnalysisJson()),
        parseJson(e.getObjectionAnalysisJson()),
        parseJson(e.getNextPracticeJson()),
        e.getCreatedAt());
  }

  private static List<String> parseList(String json) {
    if (json == null || json.isBlank()) return Collections.emptyList();
    try {
      return MAPPER.readValue(
          json, MAPPER.getTypeFactory().constructCollectionType(List.class, String.class));
    } catch (Exception ex) {
      log.warn("Failed to parse evaluation JSON list: {}", ex.getMessage());
      return Collections.emptyList();
    }
  }

  private static JsonNode parseJson(String json) {
    if (json == null || json.isBlank()) return null;
    try {
      return MAPPER.readTree(json);
    } catch (Exception ex) {
      log.warn("Failed to parse evaluation JSON node: {}", ex.getMessage());
      return null;
    }
  }
}
