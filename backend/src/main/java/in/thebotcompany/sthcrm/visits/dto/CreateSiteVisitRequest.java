package in.thebotcompany.sthcrm.visits.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CreateSiteVisitRequest(
    @NotNull UUID leadId,
    @NotNull UUID projectId,
    @NotNull Instant scheduledAt,
    Integer durationMinutes,
    UUID assignedExecutiveUserId,
    List<UUID> assistingUserIds,
    Boolean transportRequired,
    String pickupLocation,
    Instant pickupTime,
    Integer attendeesExpected,
    String internalNotes) {}
