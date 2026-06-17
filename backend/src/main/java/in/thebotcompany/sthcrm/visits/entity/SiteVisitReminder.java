package in.thebotcompany.sthcrm.visits.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "site_visit_reminders")
@Getter
@Setter
@NoArgsConstructor
public class SiteVisitReminder {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "site_visit_id", nullable = false)
  private UUID siteVisitId;

  @Column(name = "recipient_type", nullable = false, length = 20)
  private String recipientType;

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
