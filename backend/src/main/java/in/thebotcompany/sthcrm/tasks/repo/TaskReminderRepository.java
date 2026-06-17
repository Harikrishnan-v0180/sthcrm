package in.thebotcompany.sthcrm.tasks.repo;

import in.thebotcompany.sthcrm.tasks.entity.TaskReminder;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TaskReminderRepository extends JpaRepository<TaskReminder, UUID> {

  List<TaskReminder> findByStatusAndScheduledAtBefore(String status, Instant time);
}
