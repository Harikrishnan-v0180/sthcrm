package in.thebotcompany.sthcrm.leads.repo;

import in.thebotcompany.sthcrm.leads.entity.LeadScore;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadScoreRepository extends JpaRepository<LeadScore, UUID> {

  List<LeadScore> findByLeadIdOrderByCalculatedAtDesc(UUID leadId);

  Optional<LeadScore> findFirstByLeadIdOrderByCalculatedAtDesc(UUID leadId);
}
