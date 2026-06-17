package in.thebotcompany.sthcrm.visits.repo;

import in.thebotcompany.sthcrm.visits.entity.SiteVisitReminder;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SiteVisitReminderRepository extends JpaRepository<SiteVisitReminder, UUID> {

  List<SiteVisitReminder> findByStatusAndScheduledAtBefore(String status, Instant time);
}
