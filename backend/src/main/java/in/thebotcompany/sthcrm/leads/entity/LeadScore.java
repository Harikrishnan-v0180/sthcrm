package in.thebotcompany.sthcrm.leads.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "lead_scores")
@Getter
@Setter
@NoArgsConstructor
public class LeadScore {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(nullable = false)
  private int score;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private LeadTemperature tier;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "factors_json", nullable = false, columnDefinition = "JSONB")
  private String factorsJson;

  @Column(name = "model_version", nullable = false, length = 20)
  private String modelVersion = "rule_v1";

  @Column(name = "calculated_at", nullable = false)
  private Instant calculatedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    this.createdAt = now;
    if (this.calculatedAt == null) {
      this.calculatedAt = now;
    }
  }
}
