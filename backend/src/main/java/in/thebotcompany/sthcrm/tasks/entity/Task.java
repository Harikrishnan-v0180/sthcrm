package in.thebotcompany.sthcrm.tasks.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "tasks")
@Getter
@Setter
@NoArgsConstructor
public class Task extends TenantAwareEntity {

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(name = "assigned_user_id", nullable = false)
  private UUID assignedUserId;

  @Column(name = "created_by_user_id", nullable = false)
  private UUID createdByUserId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private TaskType type;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private TaskStatus status = TaskStatus.pending;

  @Column(nullable = false)
  private String title;

  @Column(columnDefinition = "TEXT")
  private String description;

  @Column(name = "scheduled_for", nullable = false)
  private Instant scheduledFor;

  @Column(name = "due_by", nullable = false)
  private Instant dueBy;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Column(name = "completion_notes", columnDefinition = "TEXT")
  private String completionNotes;

  @Column(name = "skip_reason", columnDefinition = "TEXT")
  private String skipReason;

  @Column(name = "next_task_id")
  private UUID nextTaskId;

  @Column(name = "archived_at")
  private Instant archivedAt;
}
