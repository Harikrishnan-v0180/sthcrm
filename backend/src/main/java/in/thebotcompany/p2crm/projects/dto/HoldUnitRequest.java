package in.thebotcompany.p2crm.projects.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record HoldUnitRequest(
    @NotNull(message = "held_for_lead_id is required") UUID heldForLeadId,
    Integer durationMinutes) {}
