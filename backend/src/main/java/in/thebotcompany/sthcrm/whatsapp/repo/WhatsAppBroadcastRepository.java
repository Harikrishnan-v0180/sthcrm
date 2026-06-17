package in.thebotcompany.sthcrm.whatsapp.repo;

import in.thebotcompany.sthcrm.whatsapp.entity.BroadcastStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppBroadcast;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WhatsAppBroadcastRepository extends JpaRepository<WhatsAppBroadcast, UUID> {

  List<WhatsAppBroadcast> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID tenantId);

  /**
   * Used by the @Scheduled poller. Cross-tenant on purpose — the job runs
   * outside any request context. The caller sets the tenant before doing
   * anything that needs it.
   */
  @Query(
      "SELECT b FROM WhatsAppBroadcast b"
          + " WHERE b.status = :status"
          + " AND b.scheduledAt <= :now"
          + " AND b.deletedAt IS NULL")
  List<WhatsAppBroadcast> findDue(
      @Param("status") BroadcastStatus status, @Param("now") Instant now);
}
