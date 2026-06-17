package in.thebotcompany.sthcrm.notifications.repo;

import in.thebotcompany.sthcrm.notifications.entity.Notification;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

  Page<Notification> findByTenantIdAndUserIdOrderByCreatedAtDesc(
      UUID tenantId, UUID userId, Pageable pageable);

  long countByTenantIdAndUserIdAndIsReadFalse(UUID tenantId, UUID userId);

  @Modifying
  @Query(
      "UPDATE Notification n SET n.isRead = true, n.readAt = CURRENT_TIMESTAMP "
          + "WHERE n.tenantId = :tenantId AND n.userId = :userId AND n.isRead = false")
  int markAllAsReadByTenantIdAndUserId(
      @Param("tenantId") UUID tenantId, @Param("userId") UUID userId);

  @Query(
      "SELECT n FROM Notification n WHERE n.tenantId = :tenantId AND n.userId = :userId"
          + " AND n.isDismissed = false"
          + " AND (n.snoozedUntil IS NULL OR n.snoozedUntil <= CURRENT_TIMESTAMP)"
          + " ORDER BY n.createdAt DESC")
  Page<Notification> findActiveByUser(
      @Param("tenantId") UUID tenantId,
      @Param("userId") UUID userId,
      Pageable pageable);

  boolean existsByTenantIdAndUserIdAndTypeAndEntityIdAndCreatedAtAfter(
      UUID tenantId, UUID userId, String type, UUID entityId, Instant after);
}
