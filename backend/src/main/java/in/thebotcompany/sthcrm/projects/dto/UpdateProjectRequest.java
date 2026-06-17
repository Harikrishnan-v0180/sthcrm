package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import java.time.LocalDate;

/**
 * PATCH payload. All fields optional — only non-null values are applied. {@code code} is
 * deliberately excluded because changing it would orphan generated lead/unit display IDs.
 */
public record UpdateProjectRequest(
    String name,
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
    Long pricePerSqftMax) {}
