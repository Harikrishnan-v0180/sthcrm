package in.thebotcompany.sthcrm.tasks.service;

import in.thebotcompany.sthcrm.tasks.entity.TaskReminder;
import in.thebotcompany.sthcrm.tasks.repo.TaskReminderRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class TaskReminderJob {

  private static final Logger log = LoggerFactory.getLogger(TaskReminderJob.class);

  private final TaskReminderRepository reminderRepository;

  public TaskReminderJob(TaskReminderRepository reminderRepository) {
    this.reminderRepository = reminderRepository;
  }

  @Scheduled(fixedRate = 60000)
  @Transactional
  public void processReminders() {
    List<TaskReminder> pending =
        reminderRepository.findByStatusAndScheduledAtBefore("pending", Instant.now());

    for (TaskReminder reminder : pending) {
      log.info("Would send {} reminder for task {}", reminder.getChannel(), reminder.getTaskId());
      reminder.setStatus("sent");
      reminder.setSentAt(Instant.now());
      reminderRepository.save(reminder);
    }

    if (!pending.isEmpty()) {
      log.info("Processed {} task reminders", pending.size());
    }
  }
}
