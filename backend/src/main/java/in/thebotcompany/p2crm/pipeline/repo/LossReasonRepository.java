package in.thebotcompany.p2crm.pipeline.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.pipeline.entity.LossReason;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface LossReasonRepository extends TenantAwareRepository<LossReason> {

  List<LossReason> findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByName(UUID tenantId);
}
