package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.entity.Tower;
import java.time.Instant;
import java.util.UUID;

public record TowerResponse(
    UUID id,
    UUID projectId,
    String name,
    Integer totalFloors,
    Integer totalUnits,
    ProjectStatus status,
    Instant createdAt) {

  public static TowerResponse fromEntity(Tower t) {
    return new TowerResponse(
        t.getId(),
        t.getProjectId(),
        t.getName(),
        t.getTotalFloors(),
        t.getTotalUnits(),
        t.getStatus(),
        t.getCreatedAt());
  }
}
