package in.thebotcompany.sthcrm.visits.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface SiteVisitRepository extends TenantAwareRepository<SiteVisit> {

  // Native — JPQL can't infer the type of a null parameter in `:p IS NULL`,
  // so when any filter is absent Postgres errors out with
  // "could not determine data type of parameter".
  @Query(
      value =
          "SELECT v.* FROM site_visits v"
              + " WHERE v.tenant_id = :tenantId AND v.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND v.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND v.archived_at IS NOT NULL))"
              + " AND (CAST(:projectId AS uuid) IS NULL OR v.project_id = CAST(:projectId AS uuid))"
              + " AND (CAST(:executiveId AS uuid) IS NULL OR v.assigned_executive_user_id = CAST(:executiveId AS uuid))"
              + " AND (:status IS NULL OR v.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR v.scheduled_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR v.scheduled_at <= CAST(:dateTo AS TIMESTAMPTZ))"
              + " ORDER BY v.scheduled_at DESC",
      countQuery =
          "SELECT COUNT(*) FROM site_visits v"
              + " WHERE v.tenant_id = :tenantId AND v.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND v.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND v.archived_at IS NOT NULL))"
              + " AND (CAST(:projectId AS uuid) IS NULL OR v.project_id = CAST(:projectId AS uuid))"
              + " AND (CAST(:executiveId AS uuid) IS NULL OR v.assigned_executive_user_id = CAST(:executiveId AS uuid))"
              + " AND (:status IS NULL OR v.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR v.scheduled_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR v.scheduled_at <= CAST(:dateTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<SiteVisit> findByTenantFiltered(
      UUID tenantId,
      UUID projectId,
      UUID executiveId,
      String status,
      Instant dateFrom,
      Instant dateTo,
      boolean archivedOnly,
      Pageable pageable);

  @Query(
      "SELECT v FROM SiteVisit v WHERE v.tenantId = :tenantId AND v.deletedAt IS NULL"
          + " AND v.scheduledAt >= :from AND v.scheduledAt <= :to"
          + " ORDER BY v.scheduledAt ASC")
  List<SiteVisit> findByTenantIdAndScheduledAtBetweenAndDeletedAtIsNull(
      UUID tenantId, Instant from, Instant to);

  List<SiteVisit> findByLeadIdAndDeletedAtIsNullOrderByScheduledAtDesc(UUID leadId);

  @Query(
      "SELECT v FROM SiteVisit v WHERE v.assignedExecutiveUserId = :userId"
          + " AND v.deletedAt IS NULL"
          + " AND v.status IN (in.thebotcompany.sthcrm.visits.entity.VisitStatus.scheduled,"
          + " in.thebotcompany.sthcrm.visits.entity.VisitStatus.confirmed)"
          + " AND v.scheduledAt >= :from AND v.scheduledAt <= :to")
  List<SiteVisit> findConflicting(UUID userId, Instant from, Instant to);

  // ── Dashboard aggregation queries ──────────────────────────────────────

  @Query(
      "SELECT COUNT(v) FROM SiteVisit v"
          + " WHERE v.tenantId = :tenantId AND v.deletedAt IS NULL"
          + " AND v.assignedExecutiveUserId = :userId"
          + " AND v.scheduledAt >= :from AND v.scheduledAt <= :to")
  long countByExecutiveInRange(UUID tenantId, UUID userId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(v) FROM SiteVisit v"
          + " WHERE v.tenantId = :tenantId AND v.deletedAt IS NULL"
          + " AND v.scheduledAt >= :from AND v.scheduledAt <= :to")
  long countByTenantInRange(UUID tenantId, Instant from, Instant to);

  // ── Nudge queries ──────────────────────────────────────────────────────

  @Query(
      value =
          "SELECT v.* FROM site_visits v"
              + " WHERE v.tenant_id = :tenantId AND v.deleted_at IS NULL"
              + " AND v.status = 'done'"
              + " AND v.completed_at >= :completedAfter"
              + " AND v.completed_at <= :completedBefore"
              + " AND NOT EXISTS ("
              + "   SELECT 1 FROM tasks t"
              + "   WHERE t.lead_id = v.lead_id AND t.deleted_at IS NULL"
              + "   AND t.created_at >= v.completed_at"
              + " )",
      nativeQuery = true)
  List<SiteVisit> findCompletedWithoutFollowup(
      UUID tenantId, Instant completedAfter, Instant completedBefore);

  // ── Gamification queries ───────────────────────────────────────────────

  @Query(
      "SELECT COUNT(v) FROM SiteVisit v"
          + " WHERE v.tenantId = :tenantId AND v.deletedAt IS NULL"
          + " AND v.assignedExecutiveUserId = :userId"
          + " AND v.status = in.thebotcompany.sthcrm.visits.entity.VisitStatus.done"
          + " AND v.completedAt >= :from AND v.completedAt <= :to")
  long countCompletedByExecutiveInRange(UUID tenantId, UUID userId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(v) FROM SiteVisit v"
          + " WHERE v.tenantId = :tenantId AND v.deletedAt IS NULL"
          + " AND v.status = in.thebotcompany.sthcrm.visits.entity.VisitStatus.done"
          + " AND v.completedAt >= :from AND v.completedAt <= :to")
  long countCompletedByTenantInRange(UUID tenantId, Instant from, Instant to);
}
