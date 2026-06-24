package in.thebotcompany.p2crm.projects.dto;

import in.thebotcompany.p2crm.projects.entity.UnitStatus;
import jakarta.validation.constraints.NotNull;

public record ChangeUnitStatusRequest(
    @NotNull(message = "New status is required") UnitStatus status, String reason) {}
