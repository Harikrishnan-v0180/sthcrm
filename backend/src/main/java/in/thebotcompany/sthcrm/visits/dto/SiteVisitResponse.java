package in.thebotcompany.sthcrm.visits.dto;

import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.VisitOutcome;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record SiteVisitResponse(
    UUID id,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    UUID projectId,
    String projectName,
    Instant scheduledAt,
    int durationMinutes,
    UUID assignedExecutiveUserId,
    String executiveName,
    List<UUID> assistingUserIds,
    boolean transportRequired,
    String pickupLocation,
    Instant pickupTime,
    VisitStatus status,
    Integer attendeesExpected,
    Integer attendeesActual,
    List<UUID> unitsShown,
    String customerFeedbackText,
    Integer customerRating,
    String internalNotes,
    VisitOutcome outcome,
    String nextAction,
    LocalDate nextActionDate,
    Instant completedAt,
    Instant archivedAt,
    Instant createdAt,
    Instant updatedAt) {

  public static SiteVisitResponse fromEntity(
      SiteVisit v,
      String leadDisplayId,
      String leadName,
      String projectName,
      String executiveName) {
    return new SiteVisitResponse(
        v.getId(),
        v.getLeadId(),
        leadDisplayId,
        leadName,
        v.getProjectId(),
        projectName,
        v.getScheduledAt(),
        v.getDurationMinutes(),
        v.getAssignedExecutiveUserId(),
        executiveName,
        v.getAssistingUserIds(),
        v.isTransportRequired(),
        v.getPickupLocation(),
        v.getPickupTime(),
        v.getStatus(),
        v.getAttendeesExpected(),
        v.getAttendeesActual(),
        v.getUnitsShown(),
        v.getCustomerFeedbackText(),
        v.getCustomerRating(),
        v.getInternalNotes(),
        v.getOutcome(),
        v.getNextAction(),
        v.getNextActionDate(),
        v.getCompletedAt(),
        v.getArchivedAt(),
        v.getCreatedAt(),
        v.getUpdatedAt());
  }
}
