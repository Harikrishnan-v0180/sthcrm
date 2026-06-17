package in.thebotcompany.sthcrm.visits.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record UpdateSiteVisitRequest(
    Instant scheduledAt,
    Integer durationMinutes,
    UUID assignedExecutiveUserId,
    List<UUID> assistingUserIds,
    Boolean transportRequired,
    String pickupLocation,
    Instant pickupTime,
    Integer attendeesExpected,
    String internalNotes) {}
