package in.thebotcompany.sthcrm.tasks.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface TaskRepository extends TenantAwareRepository<Task> {

  @Query(
      value =
          "SELECT t.* FROM tasks t WHERE t.tenant_id = :tenantId AND t.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND t.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND t.archived_at IS NOT NULL))"
              + " AND (:leadId IS NULL OR t.lead_id = :leadId)"
              + " AND (:assignedUserId IS NULL OR t.assigned_user_id = :assignedUserId)"
              + " AND (:type IS NULL OR t.type = CAST(:type AS VARCHAR))"
              + " AND (:status IS NULL OR t.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR t.scheduled_for >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR t.scheduled_for <= CAST(:dateTo AS TIMESTAMPTZ))"
              + " ORDER BY t.scheduled_for ASC",
      countQuery =
          "SELECT COUNT(*) FROM tasks t WHERE t.tenant_id = :tenantId AND t.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND t.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND t.archived_at IS NOT NULL))"
              + " AND (:leadId IS NULL OR t.lead_id = :leadId)"
              + " AND (:assignedUserId IS NULL OR t.assigned_user_id = :assignedUserId)"
              + " AND (:type IS NULL OR t.type = CAST(:type AS VARCHAR))"
              + " AND (:status IS NULL OR t.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR t.scheduled_for >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR t.scheduled_for <= CAST(:dateTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<Task> findByTenantFiltered(
      UUID tenantId,
      UUID leadId,
      UUID assignedUserId,
      String type,
      String status,
      Instant dateFrom,
      Instant dateTo,
      boolean archivedOnly,
      Pageable pageable);

  @Query(
      "SELECT t FROM Task t WHERE t.tenantId = :tenantId AND t.deletedAt IS NULL"
          + " AND t.archivedAt IS NULL"
          + " AND t.assignedUserId = :userId"
          + " AND (t.status = in.thebotcompany.sthcrm.tasks.entity.TaskStatus.overdue"
          + " OR (t.status = in.thebotcompany.sthcrm.tasks.entity.TaskStatus.pending"
          + " AND t.scheduledFor >= :todayStart AND t.scheduledFor <= :todayEnd))"
          + " ORDER BY t.scheduledFor ASC")
  List<Task> findMyDayTasks(UUID tenantId, UUID userId, Instant todayStart, Instant todayEnd);

  List<Task> findByLeadIdAndDeletedAtIsNullOrderByScheduledForDesc(UUID leadId);

  long countByAssignedUserIdAndStatusAndDeletedAtIsNull(UUID userId, TaskStatus status);

  List<Task> findByTenantIdAndStatusAndDueByBeforeAndDeletedAtIsNull(
      UUID tenantId, TaskStatus status, Instant dueBy);

  List<Task> findByTenantIdAndAssignedUserIdAndStatusAndDeletedAtIsNullOrderByDueByAsc(
      UUID tenantId, UUID assignedUserId, TaskStatus status);

  // ── Dashboard aggregation queries ──────────────────────────────────────

  @Query(
      value =
          "SELECT t.assigned_user_id, COUNT(*)"
              + " FROM tasks t WHERE t.tenant_id = :tenantId AND t.deleted_at IS NULL"
              + " AND t.status = 'overdue'"
              + " GROUP BY t.assigned_user_id ORDER BY COUNT(*) DESC",
      nativeQuery = true)
  List<Object[]> countOverdueByAssignee(UUID tenantId);

  // ── Gamification queries ───────────────────────────────────────────────

  @Query(
      "SELECT COUNT(t) FROM Task t"
          + " WHERE t.tenantId = :tenantId AND t.deletedAt IS NULL"
          + " AND t.assignedUserId = :userId"
          + " AND t.status = in.thebotcompany.sthcrm.tasks.entity.TaskStatus.done"
          + " AND t.completedAt >= :from AND t.completedAt <= :to")
  long countCompletedByUserInRange(UUID tenantId, UUID userId, Instant from, Instant to);
}
