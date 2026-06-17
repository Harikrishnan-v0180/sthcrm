package in.thebotcompany.sthcrm.partner.repo;

import in.thebotcompany.sthcrm.partner.entity.PartnerApiKey;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PartnerApiKeyRepository extends JpaRepository<PartnerApiKey, UUID> {

  Optional<PartnerApiKey> findByKeyHash(String keyHash);

  List<PartnerApiKey> findByTenantIdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID tenantId);
}
