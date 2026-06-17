package in.thebotcompany.sthcrm.whatsapp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.whatsapp.entity.TemplateMetaStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppTemplate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface WhatsAppTemplateRepository extends TenantAwareRepository<WhatsAppTemplate> {

  List<WhatsAppTemplate> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID tenantId);

  List<WhatsAppTemplate> findByTenantIdAndMetaStatusAndDeletedAtIsNull(
      UUID tenantId, TemplateMetaStatus metaStatus);
}
