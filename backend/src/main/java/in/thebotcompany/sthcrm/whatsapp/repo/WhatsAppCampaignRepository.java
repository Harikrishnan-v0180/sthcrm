package in.thebotcompany.sthcrm.whatsapp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.whatsapp.entity.CampaignStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppCampaign;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

@Repository
public interface WhatsAppCampaignRepository extends TenantAwareRepository<WhatsAppCampaign> {

  Page<WhatsAppCampaign> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(
      UUID tenantId, Pageable pageable);

  List<WhatsAppCampaign> findByTenantIdAndStatusAndDeletedAtIsNull(
      UUID tenantId, CampaignStatus status);
}
