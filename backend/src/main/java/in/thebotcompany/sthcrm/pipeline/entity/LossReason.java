package in.thebotcompany.sthcrm.pipeline.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "loss_reasons")
@Getter
@Setter
@NoArgsConstructor
public class LossReason extends TenantAwareEntity {

  @Column(nullable = false, length = 200)
  private String name;

  @Column(length = 50)
  private String category;

  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;
}
