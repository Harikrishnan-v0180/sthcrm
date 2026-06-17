package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardConfig;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface LeaderboardConfigRepository extends TenantAwareRepository<LeaderboardConfig> {

  List<LeaderboardConfig> findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(UUID tenantId);
}
