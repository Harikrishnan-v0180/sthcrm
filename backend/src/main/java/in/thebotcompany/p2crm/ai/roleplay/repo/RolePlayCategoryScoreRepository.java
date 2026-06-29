package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayCategoryScore;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RolePlayCategoryScoreRepository extends JpaRepository<RolePlayCategoryScore, UUID> {

  List<RolePlayCategoryScore> findByEvaluationIdOrderByCategory(UUID evaluationId);

  List<RolePlayCategoryScore> findBySessionId(UUID sessionId);

  @Query(
      value =
          "SELECT cs.category, AVG(cs.score), MAX(cs.maximum_score)"
              + " FROM roleplay_category_scores cs"
              + " WHERE cs.session_id IN ("
              + "   SELECT s.id FROM roleplay_sessions s"
              + "   WHERE s.tenant_id = :tenantId AND s.deleted_at IS NULL"
              + "   AND (:employeeId IS NULL OR s.employee_id = :employeeId)"
              + "   AND (:projectId IS NULL OR s.project_id = :projectId)"
              + "   AND (:scenarioId IS NULL OR s.scenario_id = :scenarioId)"
              + "   AND (:languageCode IS NULL OR s.language_code = :languageCode)"
              + "   AND s.created_at >= :fromDate"
              + "   AND s.created_at <= :toDate"
              + " )"
              + " GROUP BY cs.category"
              + " ORDER BY cs.category",
      nativeQuery = true)
  List<Object[]> findCategoryAverages(
      @Param("tenantId") UUID tenantId,
      @Param("employeeId") UUID employeeId,
      @Param("projectId") UUID projectId,
      @Param("scenarioId") UUID scenarioId,
      @Param("languageCode") String languageCode,
      @Param("fromDate") Instant fromDate,
      @Param("toDate") Instant toDate);
}
