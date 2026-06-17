package in.thebotcompany.sthcrm.email.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.email.entity.EmailTemplate;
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
