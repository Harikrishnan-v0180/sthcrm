package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
          + " AND s.createdAt >= :fromDate"
          + " AND s.createdAt <= :toDate"
          + " ORDER BY s.createdAt DESC")
  Page<RolePlaySession> findFiltered(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate,
      Pageable pageable);

  long countByTenantIdAndStatusAndDeletedAtIsNull(UUID tenantId, RolePlayStatus status);

  int countByTenantIdAndDeletedAtIsNull(UUID tenantId);

  @Query(
      "SELECT AVG(e.overallScore) FROM RolePlayEvaluation e"
          + " WHERE e.sessionId IN ("
          + "   SELECT s.id FROM RolePlaySession s"
          + "   WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + "   AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + "   AND (:projectId IS NULL OR s.projectId = :projectId)"
          + "   AND s.createdAt >= :fromDate"
          + "   AND s.createdAt <= :toDate"
          + " )")
  Double findAverageScore(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  List<RolePlaySession> findByTenantIdAndEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(
      UUID tenantId, UUID employeeId);

  @Query(
      value =
          "SELECT s.employee_id, COUNT(s.id), AVG(ev.overall_score), MAX(ev.overall_score),"
              + " MAX(s.created_at)"
              + " FROM roleplay_sessions s"
              + " JOIN roleplay_evaluations ev ON ev.session_id = s.id"
              + " WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + " AND ev.overall_score IS NOT NULL"
              + " AND (:projectId IS NULL OR s.project_id = :projectId)"
              + " AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + " AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + " AND s.created_at >= :fromDate"
              + " AND s.created_at <= :toDate"
              + " GROUP BY s.employee_id"
              + " ORDER BY AVG(ev.overall_score) DESC NULLS LAST",
      nativeQuery = true)
  List<Object[]> findTeamSummary(
      @Param("tenantId") UUID tenantId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  // ── Dashboard aggregate queries ─────────────────────────────────────────────

  @Query(
      "SELECT COUNT(s) FROM RolePlaySession s"
          + " WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " AND s.status = :status"
          + " AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " AND (:scenarioId IS NULL OR s.scenarioId = :scenarioId)"
          + " AND (:languageCode IS NULL OR s.languageCode = :languageCode)"
          + " AND s.createdAt >= :fromDate"
          + " AND s.createdAt <= :toDate")
  long countByStatus(
      @Param("tenantId") UUID tenantId,
      @Param("status") RolePlayStatus status,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  @Query(
      "SELECT COUNT(DISTINCT s.employeeId) FROM RolePlaySession s"
          + " WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " AND s.status = :status"
          + " AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " AND (:scenarioId IS NULL OR s.scenarioId = :scenarioId)"
          + " AND (:languageCode IS NULL OR s.languageCode = :languageCode)"
          + " AND s.createdAt >= :fromDate"
          + " AND s.createdAt <= :toDate")
  long countDistinctParticipants(
      @Param("tenantId") UUID tenantId,
      @Param("status") RolePlayStatus status,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  /** Returns [employeeId, maxScore] for the highest-scoring employee in the range. */
  @Query(
      value =
          "SELECT s.employee_id, MAX(ev.overall_score)"
              + " FROM roleplay_sessions s"
              + " JOIN roleplay_evaluations ev ON ev.session_id = s.id"
              + " WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + " AND ev.overall_score IS NOT NULL"
              + " AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + " AND (:projectId IS NULL OR s.project_id = :projectId)"
              + " AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + " AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + " AND s.created_at >= :fromDate"
              + " AND s.created_at <= :toDate"
              + " GROUP BY s.employee_id"
              + " ORDER BY MAX(ev.overall_score) DESC NULLS LAST",
      nativeQuery = true)
  List<Object[]> findTopScoreRows(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  /** Recent sessions ordered by createdAt desc; used to build the Recent Sessions card. */
  @Query(
      "SELECT s FROM RolePlaySession s"
          + " WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " AND (:employeeId IS NULL OR s.employeeId = :employeeId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " AND (:scenarioId IS NULL OR s.scenarioId = :scenarioId)"
          + " AND (:languageCode IS NULL OR s.languageCode = :languageCode)"
          + " AND s.createdAt >= :fromDate"
          + " AND s.createdAt <= :toDate"
          + " ORDER BY s.createdAt DESC")
  List<RolePlaySession> findRecentForDashboard(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate,
      Pageable pageable);
}
