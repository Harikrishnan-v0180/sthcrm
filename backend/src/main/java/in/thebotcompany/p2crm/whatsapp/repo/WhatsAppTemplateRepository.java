package in.thebotcompany.p2crm.whatsapp.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.whatsapp.entity.TemplateMetaStatus;
import in.thebotcompany.p2crm.whatsapp.entity.WhatsAppTemplate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface WhatsAppTemplateRepository extends TenantAwareRepository<WhatsAppTemplate> {

  List<WhatsAppTemplate> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID tenantId);

  List<WhatsAppTemplate> findByTenantIdAndMetaStatusAndDeletedAtIsNull(
      UUID tenantId, TemplateMetaStatus metaStatus);
}
