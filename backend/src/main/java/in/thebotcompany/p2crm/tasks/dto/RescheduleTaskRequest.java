package in.thebotcompany.p2crm.tasks.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record RescheduleTaskRequest(
    @NotNull Instant newScheduledFor, @NotNull Instant newDueBy, String reason) {}
