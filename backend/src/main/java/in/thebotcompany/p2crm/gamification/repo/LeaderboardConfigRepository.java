package in.thebotcompany.p2crm.gamification.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.gamification.entity.LeaderboardConfig;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface LeaderboardConfigRepository extends TenantAwareRepository<LeaderboardConfig> {

  List<LeaderboardConfig> findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(UUID tenantId);
}
