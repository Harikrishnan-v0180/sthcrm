package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProjectResponse(
    UUID id,
    String name,
    String code,
    String reraNumber,
    String address,
    String city,
    String state,
    ProjectStatus status,
    LocalDate launchDate,
    LocalDate possessionDate,
    String brochureUrl,
    String masterPlanUrl,
    Long pricePerSqftMin,
    Long pricePerSqftMax,
    int layoutCols,
    Instant archivedAt,
    Instant createdAt,
    Instant updatedAt) {

  public static ProjectResponse fromEntity(Project p) {
    return new ProjectResponse(
        p.getId(),
        p.getName(),
        p.getCode(),
        p.getReraNumber(),
        p.getAddress(),
        p.getCity(),
        p.getState(),
        p.getStatus(),
        p.getLaunchDate(),
        p.getPossessionDate(),
        p.getBrochureUrl(),
        p.getMasterPlanUrl(),
        p.getPricePerSqftMin(),
        p.getPricePerSqftMax(),
        p.getLayoutCols(),
        p.getArchivedAt(),
        p.getCreatedAt(),
        p.getUpdatedAt());
  }
}
