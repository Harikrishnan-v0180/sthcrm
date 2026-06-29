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
@Table(name = "roleplay_skill_snapshots")
@Getter
@Setter
@NoArgsConstructor
public class RolePlaySkillSnapshot {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "builder_run_id", nullable = false, updatable = false)
  private UUID builderRunId;

  @Enumerated(EnumType.STRING)
  @Column(name = "skill_category", nullable = false, length = 40)
  private SkillCategory skillCategory;

  @Column(nullable = false, precision = 6, scale = 2)
  private BigDecimal score;

  @Column(nullable = false, precision = 4, scale = 3)
  private BigDecimal confidence = BigDecimal.ONE;

  @Column(name = "source_count", nullable = false)
  private int sourceCount = 0;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "source_breakdown_json", columnDefinition = "JSONB")
  private String sourceBreakdownJson;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
