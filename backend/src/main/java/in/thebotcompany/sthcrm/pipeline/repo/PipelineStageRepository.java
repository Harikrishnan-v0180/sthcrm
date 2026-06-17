package in.thebotcompany.sthcrm.pipeline.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.pipeline.entity.PipelineStage;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface PipelineStageRepository extends TenantAwareRepository<PipelineStage> {

  List<PipelineStage> findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(
      UUID tenantId);

  Optional<PipelineStage> findByTenantIdAndNameAndDeletedAtIsNull(UUID tenantId, String name);
}
