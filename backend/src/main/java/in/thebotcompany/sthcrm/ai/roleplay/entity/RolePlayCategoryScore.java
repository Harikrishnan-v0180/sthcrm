package in.thebotcompany.sthcrm.ai.roleplay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "roleplay_category_scores")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayCategoryScore {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "evaluation_id", nullable = false, updatable = false)
  private UUID evaluationId;

  @Column(name = "session_id", nullable = false, updatable = false)
  private UUID sessionId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 40)
  private EvaluationCategory category;

  @Column(nullable = false)
  private int score;

  @Column(name = "maximum_score")
  private Integer maximumScore;

  @Column(length = 20)
  private String label;

  @Column(columnDefinition = "TEXT")
  private String feedback;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "strengths_json", columnDefinition = "JSONB")
  private String strengthsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "improvements_json", columnDefinition = "JSONB")
  private String improvementsJson;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
