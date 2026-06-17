package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.AchievementThreshold;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface AchievementThresholdRepository
    extends TenantAwareRepository<AchievementThreshold> {

  List<AchievementThreshold> findByTenantIdAndDeletedAtIsNull(UUID tenantId);

  List<AchievementThreshold> findByTenantIdAndMetricAndDeletedAtIsNull(
      UUID tenantId, LeaderboardMetric metric);
}
