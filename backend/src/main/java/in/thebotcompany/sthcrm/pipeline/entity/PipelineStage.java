package in.thebotcompany.sthcrm.pipeline.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "pipeline_stages")
@Getter
@Setter
@NoArgsConstructor
public class PipelineStage extends TenantAwareEntity {

  @Column(nullable = false, length = 30)
  private String name;

  @Column(name = "display_name", nullable = false, length = 100)
  private String displayName;

  @Column(name = "order_index", nullable = false)
  private int orderIndex;

  @Column(length = 30)
  private String color;

  @Column(name = "sla_hours")
  private Integer slaHours;

  @Column(name = "is_won_stage", nullable = false)
  private boolean isWonStage;

  @Column(name = "is_lost_stage", nullable = false)
  private boolean isLostStage;

  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;
}
