package in.thebotcompany.sthcrm.pipeline.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.pipeline.entity.LossReason;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface LossReasonRepository extends TenantAwareRepository<LossReason> {

  List<LossReason> findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByName(UUID tenantId);
}
