package in.thebotcompany.p2crm.gamification.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.gamification.entity.AchievementThreshold;
import in.thebotcompany.p2crm.gamification.enums.LeaderboardMetric;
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
