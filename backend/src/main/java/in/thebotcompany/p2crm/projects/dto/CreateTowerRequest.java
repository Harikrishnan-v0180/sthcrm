package in.thebotcompany.p2crm.projects.dto;

import in.thebotcompany.p2crm.projects.entity.ProjectStatus;
import jakarta.validation.constraints.NotBlank;

public record CreateTowerRequest(
    @NotBlank(message = "Tower name is required") String name,
    Integer totalFloors,
    Integer totalUnits,
    ProjectStatus status) {}
