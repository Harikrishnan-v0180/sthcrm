package in.thebotcompany.sthcrm.ai.roleplay.dto;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayPersona;
import java.util.UUID;

public record PersonaResponse(UUID id, String name, String description, String traits) {
  public static PersonaResponse fromEntity(RolePlayPersona p) {
    return new PersonaResponse(p.getId(), p.getName(), p.getDescription(), p.getTraits());
  }
}
