package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Runs broadcast sends off the request thread.
 *
 * <p>Lives on a separate bean (not inside WhatsAppService) so Spring's @Async
 * proxy actually fires. Self-invoked async methods skip the proxy and run
 * synchronously — a subtle Spring footgun.
 *
 * <p>Tenant context: a new thread has no TenantContextHolder, so we receive
 * tenantId explicitly and re-set it before any DB call. WhatsAppService
 * methods that depend on TenantContextHolder.getTenantId() then work
 * normally.
 *
 * <p>We pass the broadcast UUID across the thread boundary, not the entity —
 * carrying a detached entity from the outer @Transactional through @Async
 * was triggering ObjectOptimisticLockingFailureException on save (version
 * drift between the calling tx's snapshot and the row's actual state).
 */
@Component
public class BroadcastDispatcher {

  private static final Logger log = LoggerFactory.getLogger(BroadcastDispatcher.class);

  private final WhatsAppService whatsAppService;

  // @Lazy to break the BroadcastDispatcher -> WhatsAppService -> ... -> dispatcher
  // initialisation cycle Spring would otherwise complain about.
  public BroadcastDispatcher(@Lazy WhatsAppService whatsAppService) {
    this.whatsAppService = whatsAppService;
  }

  @Async
  public void dispatch(
      UUID broadcastId,
      List<UUID> leadIds,
      List<String> variables,
      UUID userId,
      UUID tenantId) {
    TenantContextHolder.setTenantId(tenantId);
    try {
      whatsAppService.executeBroadcast(broadcastId, leadIds, variables, userId);
    } catch (Exception e) {
      log.error("Async broadcast {} failed: {}", broadcastId, e.getMessage(), e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
