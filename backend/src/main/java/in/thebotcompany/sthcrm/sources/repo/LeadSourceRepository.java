package in.thebotcompany.sthcrm.sources.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadSourceRepository extends TenantAwareRepository<LeadSource> {

  @Query("SELECT s FROM LeadSource s WHERE s.webhookToken = :token AND s.deletedAt IS NULL")
  Optional<LeadSource> findByWebhookToken(UUID token);

  @Query(
      "SELECT s FROM LeadSource s WHERE s.tenantId = :tenantId AND s.deletedAt IS NULL"
          + " ORDER BY s.name ASC")
  Page<LeadSource> findAllByTenantIdPaged(UUID tenantId, Pageable pageable);
}
