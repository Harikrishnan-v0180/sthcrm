package in.thebotcompany.sthcrm.projects.repo;

import in.thebotcompany.sthcrm.projects.entity.UnitStatusHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UnitStatusHistoryRepository extends JpaRepository<UnitStatusHistory, UUID> {

  List<UnitStatusHistory> findByUnitIdOrderByChangedAtDesc(UUID unitId);
}
