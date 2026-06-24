package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayRecommendedResponse;
import java.util.UUID;

public record RecommendedResponseItem(
    UUID id,
    int turnSequence,
    String employeeResponse,
    String recommendedResponse,
    String reason) {

  public static RecommendedResponseItem fromEntity(RolePlayRecommendedResponse r) {
    return new RecommendedResponseItem(
        r.getId(), r.getTurnSequence(),
        r.getEmployeeResponse(), r.getRecommendedResponse(), r.getReason());
  }
}
