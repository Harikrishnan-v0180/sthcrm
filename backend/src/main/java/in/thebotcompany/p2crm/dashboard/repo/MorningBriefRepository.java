package in.thebotcompany.p2crm.dashboard.repo;

import in.thebotcompany.p2crm.dashboard.entity.MorningBrief;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MorningBriefRepository extends JpaRepository<MorningBrief, UUID> {

  Optional<MorningBrief> findByTenantIdAndUserIdAndBriefDate(
      UUID tenantId, UUID userId, LocalDate briefDate);
}
