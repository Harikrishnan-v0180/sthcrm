package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CoachDebriefSessionRepository extends JpaRepository<CoachDebriefSession, UUID> {

  Optional<CoachDebriefSession> findByRoleplaySessionId(UUID roleplaySessionId);

  Optional<CoachDebriefSession> findByIdAndEmployeeId(UUID id, UUID employeeId);

  long countByTenantId(UUID tenantId);

  long countByTenantIdAndStatus(UUID tenantId, CoachDebriefStatus status);

  @Query("""
      SELECT d FROM CoachDebriefSession d
      WHERE d.tenantId = :tenantId
        AND (:from IS NULL OR d.startedAt >= :from)
        AND (:to   IS NULL OR d.startedAt <= :to)
      ORDER BY d.startedAt DESC
      """)
  List<CoachDebriefSession> findByTenantIdAndDateRange(
      @Param("tenantId") UUID tenantId,
      @Param("from") Instant from,
      @Param("to") Instant to);
}
