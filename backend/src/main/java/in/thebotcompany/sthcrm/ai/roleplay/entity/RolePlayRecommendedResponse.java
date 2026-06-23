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
@Table(name = "roleplay_recommended_response")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayRecommendedResponse {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "evaluation_id", nullable = false, updatable = false)
  private UUID evaluationId;

  @Column(name = "turn_sequence", nullable = false)
  private int turnSequence;

  @Column(name = "employee_response", columnDefinition = "TEXT")
  private String employeeResponse;

  @Column(name = "recommended_response", nullable = false, columnDefinition = "TEXT")
  private String recommendedResponse;

  @Column(columnDefinition = "TEXT")
  private String reason;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
