package in.thebotcompany.p2crm.email.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.email.entity.EmailTemplate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface EmailTemplateRepository extends TenantAwareRepository<EmailTemplate> {

  List<EmailTemplate> findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID tenantId);

  List<EmailTemplate> findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(UUID tenantId);

  Optional<EmailTemplate> findByTenantIdAndNameAndDeletedAtIsNull(UUID tenantId, String name);
}
