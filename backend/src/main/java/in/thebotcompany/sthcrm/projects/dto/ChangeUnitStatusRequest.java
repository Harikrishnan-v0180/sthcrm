package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import jakarta.validation.constraints.NotNull;

public record ChangeUnitStatusRequest(
    @NotNull(message = "New status is required") UnitStatus status, String reason) {}
