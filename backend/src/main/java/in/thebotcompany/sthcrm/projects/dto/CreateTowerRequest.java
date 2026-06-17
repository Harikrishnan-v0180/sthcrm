package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import jakarta.validation.constraints.NotBlank;

public record CreateTowerRequest(
    @NotBlank(message = "Tower name is required") String name,
    Integer totalFloors,
    Integer totalUnits,
    ProjectStatus status) {}
