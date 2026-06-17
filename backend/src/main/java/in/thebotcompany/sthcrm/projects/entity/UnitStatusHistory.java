package in.thebotcompany.sthcrm.projects.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "unit_status_history")
@Getter
@Setter
@NoArgsConstructor
public class UnitStatusHistory {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "unit_id", nullable = false)
  private UUID unitId;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "from_status", nullable = false, length = 20)
  private String fromStatus;

  @Column(name = "to_status", nullable = false, length = 20)
  private String toStatus;

  @Column(name = "changed_by")
  private UUID changedBy;

  @Column(name = "changed_at", nullable = false)
  private Instant changedAt;

  @Column(columnDefinition = "TEXT")
  private String reason;

  @PrePersist
  protected void onCreate() {
    if (this.changedAt == null) {
      this.changedAt = Instant.now();
    }
  }
}
