package in.thebotcompany.sthcrm.common.audit;

import in.thebotcompany.sthcrm.common.SpringContextHolder;
import in.thebotcompany.sthcrm.common.entity.BaseEntity;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PostUpdate;
import jakarta.persistence.PreRemove;

/**
 * JPA EntityListener that delegates to AuditService for writing audit records. Uses
 * SpringContextHolder to resolve the AuditService bean since JPA listeners are not managed by
 * Spring.
 */
public class AuditEntityListener {

  @PostPersist
  public void onPostPersist(Object entity) {
    if (entity instanceof BaseEntity baseEntity) {
      AuditService auditService = SpringContextHolder.getBean(AuditService.class);
      if (auditService != null) {
        auditService.logCreate(baseEntity);
      }
    }
  }

  @PostUpdate
  public void onPostUpdate(Object entity) {
    if (entity instanceof BaseEntity baseEntity) {
      AuditService auditService = SpringContextHolder.getBean(AuditService.class);
      if (auditService != null) {
        // Before-state tracking will be enhanced in M1 when we have proper change tracking
        auditService.logUpdate(baseEntity, null);
      }
    }
  }

  @PreRemove
  public void onPreRemove(Object entity) {
    if (entity instanceof BaseEntity baseEntity) {
      AuditService auditService = SpringContextHolder.getBean(AuditService.class);
      if (auditService != null) {
        auditService.logDelete(baseEntity);
      }
    }
  }
}
