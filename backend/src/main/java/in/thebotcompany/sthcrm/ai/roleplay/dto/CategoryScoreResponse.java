package in.thebotcompany.sthcrm.ai.roleplay.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayCategoryScore;
import java.util.Collections;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public record CategoryScoreResponse(
    EvaluationCategory category,
    int score,
    int maximumScore,
    String label,
    String feedback,
    List<EvaluationEvidenceItem> evidence,
    List<String> strengths,
    List<String> improvements) {

  private static final Logger log = LoggerFactory.getLogger(CategoryScoreResponse.class);
  private static final ObjectMapper MAPPER = new ObjectMapper();

  public static CategoryScoreResponse fromEntity(
      RolePlayCategoryScore cs, List<EvaluationEvidenceItem> evidence) {
    return new CategoryScoreResponse(
        cs.getCategory(),
        cs.getScore(),
        cs.getMaximumScore() != null ? cs.getMaximumScore() : 0,
        cs.getLabel(),
        cs.getFeedback(),
        evidence != null ? evidence : List.of(),
        parseList(cs.getStrengthsJson()),
        parseList(cs.getImprovementsJson()));
  }

  private static List<String> parseList(String json) {
    if (json == null || json.isBlank()) return Collections.emptyList();
    try {
      return MAPPER.readValue(
          json, MAPPER.getTypeFactory().constructCollectionType(List.class, String.class));
    } catch (Exception ex) {
      log.warn("Failed to parse category score JSON list: {}", ex.getMessage());
      return Collections.emptyList();
    }
  }
}
