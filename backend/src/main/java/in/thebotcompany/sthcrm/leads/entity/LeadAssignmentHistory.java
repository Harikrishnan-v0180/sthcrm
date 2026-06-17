package in.thebotcompany.sthcrm.leads.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "lead_assignment_history")
@Getter
@Setter
@NoArgsConstructor
public class LeadAssignmentHistory {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "from_user_id")
  private UUID fromUserId;

  @Column(name = "to_user_id", nullable = false)
  private UUID toUserId;

  @Column(name = "assigned_by", nullable = false)
  private UUID assignedBy;

  @Column(columnDefinition = "TEXT")
  private String reason;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    if (this.createdAt == null) {
      this.createdAt = Instant.now();
    }
  }
}
