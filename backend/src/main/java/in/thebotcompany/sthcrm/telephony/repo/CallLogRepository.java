package in.thebotcompany.sthcrm.telephony.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.telephony.entity.CallDirection;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface CallLogRepository extends TenantAwareRepository<CallLog> {

  // Native — `:p IS NULL` against a null enum makes Postgres unable to infer
  // the parameter type (same bug as Email/WhatsApp repos).
  @Query(
      value =
          "SELECT c.* FROM call_logs c"
              + " WHERE c.tenant_id = :tenantId AND c.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR c.lead_id = CAST(:leadId AS uuid))"
              + " AND (CAST(:executiveUserId AS uuid) IS NULL OR c.executive_user_id = CAST(:executiveUserId AS uuid))"
              + " AND (:direction IS NULL OR c.direction = CAST(:direction AS VARCHAR))"
              + " AND (:status IS NULL OR c.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR c.initiated_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR c.initiated_at <= CAST(:dateTo AS TIMESTAMPTZ))"
              + " ORDER BY c.created_at DESC",
      countQuery =
          "SELECT COUNT(*) FROM call_logs c"
              + " WHERE c.tenant_id = :tenantId AND c.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR c.lead_id = CAST(:leadId AS uuid))"
              + " AND (CAST(:executiveUserId AS uuid) IS NULL OR c.executive_user_id = CAST(:executiveUserId AS uuid))"
              + " AND (:direction IS NULL OR c.direction = CAST(:direction AS VARCHAR))"
              + " AND (:status IS NULL OR c.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR c.initiated_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR c.initiated_at <= CAST(:dateTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<CallLog> findByTenantFiltered(
      UUID tenantId,
      UUID leadId,
      UUID executiveUserId,
      String direction,
      String status,
      Instant dateFrom,
      Instant dateTo,
      Pageable pageable);

  List<CallLog> findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID leadId);

  Optional<CallLog> findByProviderCallIdAndDeletedAtIsNull(String providerCallId);

  List<CallLog> findByTenantIdAndCustomerPhoneAndDeletedAtIsNull(UUID tenantId, String customerPhone);

  // ── Gamification queries ───────────────────────────────────────────────

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.executiveUserId = :userId"
          + " AND c.status = in.thebotcompany.sthcrm.telephony.entity.CallStatus.completed"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countCompletedByExecutiveInRange(UUID tenantId, UUID userId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.status = in.thebotcompany.sthcrm.telephony.entity.CallStatus.completed"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countCompletedInRange(UUID tenantId, Instant from, Instant to);

  // ── Dashboard call overview queries ────────────────────────────────────

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countByTenantInRange(UUID tenantId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.status IN (in.thebotcompany.sthcrm.telephony.entity.CallStatus.connected,"
          + " in.thebotcompany.sthcrm.telephony.entity.CallStatus.completed)"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countConnectedOrCompletedInRange(UUID tenantId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.executiveUserId = :userId"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countByExecutiveInRange(UUID tenantId, UUID userId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(c) FROM CallLog c"
          + " WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND c.executiveUserId = :userId"
          + " AND c.status IN (in.thebotcompany.sthcrm.telephony.entity.CallStatus.connected,"
          + " in.thebotcompany.sthcrm.telephony.entity.CallStatus.completed)"
          + " AND c.initiatedAt >= :from AND c.initiatedAt <= :to")
  long countConnectedOrCompletedByExecutiveInRange(
      UUID tenantId, UUID userId, Instant from, Instant to);
}
