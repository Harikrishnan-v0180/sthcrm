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

@Entity
@Table(name = "roleplay_builder_runs")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayBuilderRun {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "employee_id", nullable = false, updatable = false)
  private UUID employeeId;

  @Column(name = "initiated_by", nullable = false, updatable = false)
  private UUID initiatedBy;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 40)
  private BuilderRunStatus status = BuilderRunStatus.ANALYSING;

  @Column(name = "analysis_confidence", precision = 4, scale = 3)
  private BigDecimal analysisConfidence;

  @Column(name = "selected_project_id")
  private UUID selectedProjectId;

  @Column(name = "created_session_id")
  private UUID createdSessionId;

  @Column(name = "idempotency_key", length = 100)
  private String idempotencyKey;

  @Column(name = "started_at", nullable = false, updatable = false)
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    this.createdAt = now;
    this.updatedAt = now;
    if (this.startedAt == null) this.startedAt = now;
  }

  @jakarta.persistence.PreUpdate
  protected void onUpdate() {
    this.updatedAt = Instant.now();
  }
}
