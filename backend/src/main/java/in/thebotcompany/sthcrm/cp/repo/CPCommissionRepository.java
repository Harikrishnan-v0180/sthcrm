package in.thebotcompany.sthcrm.cp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.cp.entity.CPCommission;
import in.thebotcompany.sthcrm.cp.entity.CommissionStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface CPCommissionRepository extends TenantAwareRepository<CPCommission> {

  List<CPCommission> findByChannelPartnerIdAndDeletedAtIsNull(UUID channelPartnerId);

  List<CPCommission> findByLeadIdAndDeletedAtIsNull(UUID leadId);

  @Query(
      "SELECT c FROM CPCommission c WHERE c.tenantId = :tenantId AND c.deletedAt IS NULL"
          + " AND (:channelPartnerId IS NULL OR c.channelPartnerId = :channelPartnerId)"
          + " AND (:status IS NULL OR c.status = :status)"
          + " ORDER BY c.createdAt DESC")
  Page<CPCommission> findByTenantFiltered(
      UUID tenantId, UUID channelPartnerId, CommissionStatus status, Pageable pageable);
}
