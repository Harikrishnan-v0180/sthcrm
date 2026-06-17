package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.ExecutiveAchievement;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface ExecutiveAchievementRepository
    extends TenantAwareRepository<ExecutiveAchievement> {

  List<ExecutiveAchievement> findByTenantIdAndUserIdAndDeletedAtIsNull(
      UUID tenantId, UUID userId);

  boolean existsByTenantIdAndThresholdIdAndUserIdAndDeletedAtIsNull(
      UUID tenantId, UUID thresholdId, UUID userId);
}
