package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.StreakQuota;
import in.thebotcompany.sthcrm.gamification.enums.StreakType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface StreakQuotaRepository extends TenantAwareRepository<StreakQuota> {

  List<StreakQuota> findByTenantIdAndDeletedAtIsNull(UUID tenantId);

  Optional<StreakQuota> findByTenantIdAndStreakTypeAndDeletedAtIsNull(
      UUID tenantId, StreakType streakType);
}
