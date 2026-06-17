package in.thebotcompany.sthcrm.pipeline.entity;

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
@Table(name = "lead_stage_history")
@Getter
@Setter
@NoArgsConstructor
public class LeadStageHistory {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(name = "from_stage", length = 30)
  private String fromStage;

  @Column(name = "to_stage", nullable = false, length = 30)
  private String toStage;

  @Column(name = "moved_by_user_id")
  private UUID movedByUserId;

  @Column(columnDefinition = "TEXT")
  private String reason;

  @Column(name = "time_in_previous_stage_seconds")
  private Long timeInPreviousStageSec;

  @Column(name = "moved_at", nullable = false)
  private Instant movedAt;

  @PrePersist
  protected void onCreate() {
    if (this.movedAt == null) {
      this.movedAt = Instant.now();
    }
  }
}
