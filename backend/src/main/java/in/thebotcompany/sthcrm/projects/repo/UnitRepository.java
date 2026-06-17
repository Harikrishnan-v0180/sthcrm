package in.thebotcompany.sthcrm.projects.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface UnitRepository extends TenantAwareRepository<Unit> {

  @Query(
      "SELECT u FROM Unit u WHERE u.projectId = :projectId AND u.tenantId = :tenantId"
          + " AND u.deletedAt IS NULL"
          + " AND (:towerId IS NULL OR u.towerId = :towerId)"
          + " AND (:status IS NULL OR u.status = :status)"
          + " AND (:floor IS NULL OR u.floor = :floor)")
  Page<Unit> findByProjectFiltered(
      UUID projectId,
      UUID tenantId,
      UUID towerId,
      UnitStatus status,
      Integer floor,
      Pageable pageable);

  @Query(
      value =
          "SELECT status, COUNT(*) AS cnt FROM units"
              + " WHERE project_id = :projectId AND tenant_id = :tenantId AND deleted_at IS NULL"
              + " GROUP BY status",
      nativeQuery = true)
  List<Object[]> countByStatusForProject(UUID projectId, UUID tenantId);

  @Modifying
  @Query(
      value =
          "UPDATE units SET status = 'held', held_by_user_id = :userId,"
              + " held_until = :heldUntil, held_for_lead_id = :leadId,"
              + " version = version + 1, updated_at = now()"
              + " WHERE id = :unitId AND tenant_id = :tenantId"
              + " AND status = 'available' AND deleted_at IS NULL",
      nativeQuery = true)
  int atomicHold(UUID unitId, UUID tenantId, UUID userId, Instant heldUntil, UUID leadId);

  @Query(
      "SELECT u FROM Unit u WHERE u.status ="
          + " in.thebotcompany.sthcrm.projects.entity.UnitStatus.held"
          + " AND u.heldUntil IS NOT NULL AND u.heldUntil < :now AND u.deletedAt IS NULL")
  List<Unit> findExpiredHolds(Instant now);

  /**
   * Returns just the unit_numbers for a project — used by the bulk-create
   * endpoint to filter out duplicates before insertion (idempotency).
   */
  @Query(
      "SELECT u.unitNumber FROM Unit u WHERE u.projectId = :projectId"
          + " AND u.tenantId = :tenantId AND u.deletedAt IS NULL")
  List<String> findUnitNumbersByProject(UUID projectId, UUID tenantId);
}
