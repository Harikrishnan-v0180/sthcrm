package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RolePlayEvaluationRepository extends JpaRepository<RolePlayEvaluation, UUID> {

  Optional<RolePlayEvaluation> findBySessionId(UUID sessionId);

  @Query(
      value =
          "SELECT ev.performance_band, COUNT(ev.id)"
              + " FROM roleplay_evaluations ev"
              + " WHERE ev.performance_band IS NOT NULL"
              + " AND ev.session_id IN ("
              + "   SELECT s.id FROM roleplay_sessions s"
              + "   WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + "   AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + "   AND (:projectId IS NULL OR s.project_id = :projectId)"
              + "   AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + "   AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + "   AND s.created_at >= :fromDate"
              + "   AND s.created_at <= :toDate"
              + " )"
              + " GROUP BY ev.performance_band",
      nativeQuery = true)
  List<Object[]> findBandDistribution(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  @Query(
      value =
          "SELECT s.created_at, ev.overall_score"
              + " FROM roleplay_evaluations ev"
              + " JOIN roleplay_sessions s ON s.id = ev.session_id"
              + " WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + " AND ev.overall_score IS NOT NULL"
              + " AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + " AND (:projectId IS NULL OR s.project_id = :projectId)"
              + " AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + " AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + " AND s.created_at >= :fromDate"
              + " AND s.created_at <= :toDate"
              + " ORDER BY s.created_at ASC",
      nativeQuery = true)
  List<Object[]> findScoreTrendData(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  /** Returns [createdAt, overallScore, employeeId] for trend + participant grouping. */
  @Query(
      value =
          "SELECT s.created_at, ev.overall_score, s.employee_id"
              + " FROM roleplay_evaluations ev"
              + " JOIN roleplay_sessions s ON s.id = ev.session_id"
              + " WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + " AND ev.overall_score IS NOT NULL"
              + " AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + " AND (:projectId IS NULL OR s.project_id = :projectId)"
              + " AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + " AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + " AND s.created_at >= :fromDate"
              + " AND s.created_at <= :toDate"
              + " ORDER BY s.created_at ASC",
      nativeQuery = true)
  List<Object[]> findScoreTrendDataWithParticipants(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);

  /** Batch load evaluations for a set of session IDs (for recent sessions card). */
  List<RolePlayEvaluation> findBySessionIdIn(List<UUID> sessionIds);

  @Query(
      value =
          "SELECT AVG(ev.overall_score)"
              + " FROM roleplay_evaluations ev"
              + " WHERE ev.overall_score IS NOT NULL"
              + " AND ev.session_id IN ("
              + "   SELECT s.id FROM roleplay_sessions s"
              + "   WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + "   AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + "   AND (:projectId IS NULL OR s.project_id = :projectId)"
              + "   AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + "   AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + "   AND s.created_at >= :fromDate"
              + "   AND s.created_at <= :toDate"
              + " )",
      nativeQuery = true)
  Double findAverageScoreInRange(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);
}
