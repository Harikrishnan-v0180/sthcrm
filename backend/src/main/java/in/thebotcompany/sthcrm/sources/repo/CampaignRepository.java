package in.thebotcompany.sthcrm.sources.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.sources.entity.Campaign;
import in.thebotcompany.sthcrm.sources.entity.CampaignStatus;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface CampaignRepository extends TenantAwareRepository<Campaign> {

  @Query(
      "SELECT c FROM Campaign c WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND (:sourceId IS NULL OR c.sourceId = :sourceId)"
          + " AND (:status IS NULL OR c.status = :status)")
  Page<Campaign> findByTenantFiltered(
      UUID tenantId, UUID sourceId, CampaignStatus status, Pageable pageable);
}
