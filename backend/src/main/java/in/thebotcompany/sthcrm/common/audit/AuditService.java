package in.thebotcompany.sthcrm.common.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.common.entity.BaseEntity;
import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuditService {

  private final AuditLogRepository auditLogRepository;
  private final ObjectMapper objectMapper;

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void logCreate(BaseEntity entity) {
    writeAuditLog(entity, "CREATE", null, toJson(entity));
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void logUpdate(BaseEntity entity, String beforeJson) {
    writeAuditLog(entity, "UPDATE", beforeJson, toJson(entity));
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void logDelete(BaseEntity entity) {
    writeAuditLog(entity, "DELETE", toJson(entity), null);
  }

  private void writeAuditLog(
      BaseEntity entity, String action, String beforeJson, String afterJson) {
    AuditLog auditLog = new AuditLog();

    UUID tenantId = resolveTenantId(entity);
    auditLog.setTenantId(tenantId);
    auditLog.setEntityType(entity.getClass().getSimpleName());
    auditLog.setEntityId(entity.getId());
    auditLog.setAction(action);
    auditLog.setBeforeJson(beforeJson);
    auditLog.setAfterJson(afterJson);
    auditLog.setTimestamp(Instant.now());

    // Actor context will be set from SecurityContext in auth module (M1)
    // For now, leave actorUserId null during bootstrap

    try {
      auditLogRepository.save(auditLog);
    } catch (Exception e) {
      // Audit logging must never break the main transaction
      log.error(
          "Failed to write audit log for {} {} {}",
          action,
          entity.getClass().getSimpleName(),
          entity.getId(),
          e);
    }
  }

  private UUID resolveTenantId(BaseEntity entity) {
    if (entity instanceof TenantAwareEntity tenantAware) {
      return tenantAware.getTenantId();
    }
    UUID contextTenantId = TenantContextHolder.getTenantIdOrNull();
    if (contextTenantId != null) {
      return contextTenantId;
    }
    // Fallback for system operations (e.g., tenant creation itself)
    return UUID.fromString("00000000-0000-0000-0000-000000000001");
  }

  private String toJson(Object obj) {
    try {
      return objectMapper.writeValueAsString(obj);
    } catch (JsonProcessingException e) {
      log.warn("Failed to serialize entity to JSON for audit log", e);
      return "{}";
    }
  }
}
