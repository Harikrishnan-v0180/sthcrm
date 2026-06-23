package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RolePlaySessionRepository extends JpaRepository<RolePlaySession, UUID> {

  Optional<RolePlaySession> findByIdAndTenantIdAndDeletedAtIsNull(UUID id, UUID tenantId);

  Optional<RolePlaySession> findByIdAndEmployeeIdAndDeletedAtIsNull(UUID id, UUID employeeId);

  Page<RolePlaySession> findByEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(
      UUID employeeId, Pageable pageable);

  Page<RolePlaySession> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(
      UUID tenantId, Pageable pageable);

  @Query(
      "SELECT s FROM RolePlaySession s WHERE s.tenantId = :tenantId"
          + " AND s.deletedAt IS NULL"
          + " AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " AND (:fromDate IS NULL OR s.createdAt >= :fromDate)"
          + " AND (:toDate IS NULL OR s.createdAt <= :toDate)"
          + " ORDER BY s.createdAt DESC")
  Page<RolePlaySession> findFiltered(
      UUID tenantId,
      UUID employeeId,
      UUID projectId,
      Instant fromDate,
      Instant toDate,
      Pageable pageable);

  long countByTenantIdAndStatusAndDeletedAtIsNull(UUID tenantId, RolePlayStatus status);

  @Query(
      "SELECT AVG(e.overallScore) FROM RolePlayEvaluation e"
          + " JOIN RolePlaySession s ON s.id = e.sessionId"
          + " WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " AND (:fromDate IS NULL OR s.createdAt >= :fromDate)"
          + " AND (:toDate IS NULL OR s.createdAt <= :toDate)")
  Double findAverageScore(
      UUID tenantId, UUID employeeId, UUID projectId, Instant fromDate, Instant toDate);

  List<RolePlaySession> findByTenantIdAndEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(
      UUID tenantId, UUID employeeId);
}
