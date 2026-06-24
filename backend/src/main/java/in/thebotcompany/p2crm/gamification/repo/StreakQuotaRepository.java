package in.thebotcompany.p2crm.gamification.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.gamification.entity.StreakQuota;
import in.thebotcompany.p2crm.gamification.enums.StreakType;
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
