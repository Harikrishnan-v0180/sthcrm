package in.thebotcompany.sthcrm.common.audit;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

  List<AuditLog> findByEntityTypeAndEntityIdOrderByTimestampDesc(String entityType, UUID entityId);

  List<AuditLog> findByTenantIdOrderByTimestampDesc(UUID tenantId);

  @Query(
      "SELECT a FROM AuditLog a WHERE a.tenantId = :tenantId"
          + " AND a.timestamp >= :since ORDER BY a.timestamp DESC")
  List<AuditLog> findRecentByTenantId(UUID tenantId, Instant since, Pageable pageable);
}
