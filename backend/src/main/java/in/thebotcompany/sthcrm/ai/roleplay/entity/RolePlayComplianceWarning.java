package in.thebotcompany.sthcrm.ai.roleplay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "roleplay_compliance_warning")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayComplianceWarning {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "evaluation_id", nullable = false, updatable = false)
  private UUID evaluationId;

  /** CRITICAL or WARNING */
  @Column(nullable = false, length = 20)
  private String severity;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String description;

  @Column(name = "turn_id")
  private UUID turnId;

  @Column(name = "sequence_number")
  private Integer sequenceNumber;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
