package in.thebotcompany.sthcrm.cp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.cp.entity.CPCommissionStructure;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface CPCommissionStructureRepository
    extends TenantAwareRepository<CPCommissionStructure> {

  List<CPCommissionStructure> findByChannelPartnerIdAndDeletedAtIsNull(UUID channelPartnerId);

  @Query(
      "SELECT s FROM CPCommissionStructure s"
          + " WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " AND (:channelPartnerId IS NULL OR s.channelPartnerId = :channelPartnerId)"
          + " AND (:projectId IS NULL OR s.projectId = :projectId)"
          + " ORDER BY s.effectiveFrom DESC")
  Page<CPCommissionStructure> findByTenantFiltered(
      UUID tenantId, UUID channelPartnerId, UUID projectId, Pageable pageable);
}
