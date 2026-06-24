package in.thebotcompany.p2crm.whatsapp.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.whatsapp.entity.CampaignStatus;
import in.thebotcompany.p2crm.whatsapp.entity.WhatsAppCampaign;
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
