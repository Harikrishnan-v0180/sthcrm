package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CoachRetryAttemptRepository extends JpaRepository<CoachRetryAttempt, UUID> {

  List<CoachRetryAttempt> findByDebriefSessionId(UUID debriefSessionId);

  Optional<CoachRetryAttempt> findByDebriefSessionIdAndOriginalRoleplayTurnId(
      UUID debriefSessionId, UUID originalRoleplayTurnId);

  List<CoachRetryAttempt> findByTenantId(UUID tenantId);

  @Query("SELECT AVG(a.improvement) FROM CoachRetryAttempt a WHERE a.tenantId = :tenantId")
  Double findAverageImprovementByTenantId(@Param("tenantId") UUID tenantId);
}
