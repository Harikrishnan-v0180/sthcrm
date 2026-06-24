package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayScenario;
import java.util.UUID;

public record ScenarioResponse(UUID id, String name, String description) {
  public static ScenarioResponse fromEntity(RolePlayScenario s) {
    return new ScenarioResponse(s.getId(), s.getName(), s.getDescription());
  }
}
