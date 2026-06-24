package in.thebotcompany.p2crm.auth.dto;

import in.thebotcompany.p2crm.auth.entity.Team;
import java.time.Instant;
import java.util.UUID;

public record TeamResponse(UUID id, String name, UUID managerUserId, Instant createdAt) {

  public static TeamResponse fromEntity(Team team) {
    return new TeamResponse(
        team.getId(), team.getName(), team.getManagerUserId(), team.getCreatedAt());
  }
}
