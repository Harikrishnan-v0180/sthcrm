package in.thebotcompany.sthcrm.tasks.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "task_reminders")
@Getter
@Setter
@NoArgsConstructor
public class TaskReminder {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "task_id", nullable = false)
  private UUID taskId;

  @Column(nullable = false, length = 20)
  private String channel;

  @Column(name = "scheduled_at", nullable = false)
  private Instant scheduledAt;

  @Column(name = "sent_at")
  private Instant sentAt;

  @Column(nullable = false, length = 20)
  private String status = "pending";

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
