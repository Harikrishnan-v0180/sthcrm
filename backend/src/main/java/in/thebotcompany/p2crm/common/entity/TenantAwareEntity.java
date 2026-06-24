package in.thebotcompany.p2crm.common.entity;

import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@MappedSuperclass
@Getter
@Setter
public abstract class TenantAwareEntity extends BaseEntity {

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @PrePersist
  @Override
  protected void onCreate() {
    super.onCreate();
    if (this.tenantId == null) {
      this.tenantId = TenantContextHolder.getTenantId();
    }
  }
}
