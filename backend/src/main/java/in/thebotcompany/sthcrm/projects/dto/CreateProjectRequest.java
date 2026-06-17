package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record CreateProjectRequest(
    @NotBlank(message = "Project name is required") String name,
    @NotBlank(message = "Project code is required") String code,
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
