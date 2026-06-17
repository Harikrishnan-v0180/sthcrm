package in.thebotcompany.sthcrm.tasks.dto;

import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import java.time.Instant;
import java.util.UUID;

public record TaskResponse(
    UUID id,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    UUID assignedUserId,
    String assignedUserName,
    UUID createdByUserId,
    String createdByUserName,
    TaskType type,
    TaskStatus status,
    String title,
    String description,
    Instant scheduledFor,
    Instant dueBy,
    Instant completedAt,
    String completionNotes,
    String skipReason,
    UUID nextTaskId,
    Instant archivedAt,
    Instant createdAt,
    Instant updatedAt) {

  public static TaskResponse fromEntity(
      Task t,
      String leadDisplayId,
      String leadName,
      String assignedUserName,
      String createdByUserName) {
    return new TaskResponse(
        t.getId(),
        t.getLeadId(),
        leadDisplayId,
        leadName,
        t.getAssignedUserId(),
        assignedUserName,
        t.getCreatedByUserId(),
        createdByUserName,
        t.getType(),
        t.getStatus(),
        t.getTitle(),
        t.getDescription(),
        t.getScheduledFor(),
        t.getDueBy(),
        t.getCompletedAt(),
        t.getCompletionNotes(),
        t.getSkipReason(),
        t.getNextTaskId(),
        t.getArchivedAt(),
        t.getCreatedAt(),
        t.getUpdatedAt());
  }
}
