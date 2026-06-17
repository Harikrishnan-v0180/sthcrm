package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.ExecutiveStreak;
import in.thebotcompany.sthcrm.gamification.enums.StreakType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface ExecutiveStreakRepository extends TenantAwareRepository<ExecutiveStreak> {

  List<ExecutiveStreak> findByTenantIdAndUserIdAndDeletedAtIsNull(UUID tenantId, UUID userId);

  Optional<ExecutiveStreak> findByTenantIdAndUserIdAndStreakTypeAndDeletedAtIsNull(
      UUID tenantId, UUID userId, StreakType streakType);

  List<ExecutiveStreak> findByTenantIdAndStreakTypeAndDeletedAtIsNull(
      UUID tenantId, StreakType streakType);
}
