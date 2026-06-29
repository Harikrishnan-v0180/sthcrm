package in.thebotcompany.p2crm.ai.roleplay.builder.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "roleplay_detected_weaknesses")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayDetectedWeakness {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "builder_run_id", nullable = false, updatable = false)
  private UUID builderRunId;

  @Enumerated(EnumType.STRING)
  @Column(name = "skill_category", nullable = false, length = 40)
  private SkillCategory skillCategory;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WeaknessPriority priority;

  @Column(name = "priority_score", nullable = false, precision = 8, scale = 2)
  private BigDecimal priorityScore = BigDecimal.ZERO;

  @Column(name = "skill_score", nullable = false, precision = 6, scale = 2)
  private BigDecimal skillScore;

  @Column(name = "business_impact", nullable = false, precision = 4, scale = 3)
  private BigDecimal businessImpact = new BigDecimal("0.500");

  @Column(name = "compliance_risk", nullable = false, precision = 4, scale = 3)
  private BigDecimal complianceRisk = BigDecimal.ZERO;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "evidence_json", columnDefinition = "JSONB")
  private String evidenceJson;

  @Column(name = "rank", nullable = false)
  private int rank = 1;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
