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
@Table(name = "roleplay_evidence")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayEvidence {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "category_score_id", nullable = false, updatable = false)
  private UUID categoryScoreId;

  /** Turn this evidence excerpt was drawn from. May be null if Gemini returned invalid UUID. */
  @Column(name = "turn_id")
  private UUID turnId;

  @Column(name = "sequence_number")
  private Integer sequenceNumber;

  @Column(length = 10)
  private String speaker;

  @Column(columnDefinition = "TEXT")
  private String excerpt;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String observation;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
