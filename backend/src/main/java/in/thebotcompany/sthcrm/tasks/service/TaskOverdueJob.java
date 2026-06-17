package in.thebotcompany.sthcrm.tasks.service;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@SystemBoundary
public class TaskOverdueJob {

  private static final Logger log = LoggerFactory.getLogger(TaskOverdueJob.class);

  private final TaskRepository taskRepository;
  private final TenantRepository tenantRepository;

  public TaskOverdueJob(TaskRepository taskRepository, TenantRepository tenantRepository) {
    this.taskRepository = taskRepository;
    this.tenantRepository = tenantRepository;
  }

  @Scheduled(fixedRate = 3600000)
  @Transactional
  public void markOverdueTasks() {
    List<Tenant> tenants = tenantRepository.findAll();
    int totalMarked = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        List<Task> overdueTasks =
            taskRepository.findByTenantIdAndStatusAndDueByBeforeAndDeletedAtIsNull(
                tenant.getId(), TaskStatus.pending, Instant.now());

        for (Task task : overdueTasks) {
          task.setStatus(TaskStatus.overdue);
          taskRepository.save(task);
        }

        totalMarked += overdueTasks.size();
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (totalMarked > 0) {
      log.info("Marked {} tasks as overdue across {} tenants", totalMarked, tenants.size());
    }
  }
}
