package in.thebotcompany.sthcrm.leads.repo;

import in.thebotcompany.sthcrm.leads.entity.LeadDisplayIdSequence;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadDisplayIdSequenceRepository
    extends JpaRepository<LeadDisplayIdSequence, LeadDisplayIdSequence.LeadDisplayIdSequenceId> {

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT s FROM LeadDisplayIdSequence s WHERE s.tenantId = :tenantId AND s.year = :year")
  Optional<LeadDisplayIdSequence> findForUpdate(UUID tenantId, int year);
}
