package in.thebotcompany.sthcrm.notifications.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "notification_preferences",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uq_notif_pref_tenant_user_type",
            columnNames = {"tenant_id", "user_id", "type"}))
@Getter
@Setter
@NoArgsConstructor
public class NotificationPreference {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(nullable = false, length = 50)
  private String type;

  @Column(name = "in_app", nullable = false)
  private boolean inApp = true;

  @Column(nullable = false)
  private boolean email = false;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    this.createdAt = now;
    this.updatedAt = now;
  }

  @PreUpdate
  protected void onUpdate() {
    this.updatedAt = Instant.now();
  }
}
