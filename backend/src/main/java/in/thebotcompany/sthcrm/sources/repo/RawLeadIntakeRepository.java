package in.thebotcompany.sthcrm.sources.repo;

import in.thebotcompany.sthcrm.sources.entity.RawLeadIntake;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RawLeadIntakeRepository extends JpaRepository<RawLeadIntake, UUID> {

  long countBySourceId(UUID sourceId);

  long countBySourceIdAndLeadIdIsNotNull(UUID sourceId);
}
