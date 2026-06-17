package in.thebotcompany.sthcrm.tasks.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.email.service.EmailService;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Once a day (9am IST), email each executive who has overdue tasks a single digest with the top 5
 * stalest items. The TaskOverdueJob has already flipped their status to {@code overdue} an hour
 * earlier, so we just query and send.
 */
@Component
@SystemBoundary
public class TaskOverdueDigestJob {

  private static final Logger log = LoggerFactory.getLogger(TaskOverdueDigestJob.class);

  private final TenantRepository tenantRepository;
  private final TaskRepository taskRepository;
  private final UserRepository userRepository;
  private final LeadRepository leadRepository;
  private final EmailService emailService;

  public TaskOverdueDigestJob(
      TenantRepository tenantRepository,
      TaskRepository taskRepository,
      UserRepository userRepository,
      LeadRepository leadRepository,
      EmailService emailService) {
    this.tenantRepository = tenantRepository;
    this.taskRepository = taskRepository;
    this.userRepository = userRepository;
    this.leadRepository = leadRepository;
    this.emailService = emailService;
  }

  @Scheduled(cron = "0 0 9 * * *", zone = "Asia/Kolkata")
  @Transactional
  public void sendDailyDigest() {
    List<Tenant> tenants = tenantRepository.findAll();
    int totalSent = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        // (userId, count) pairs for users with overdue tasks
        List<Object[]> rows = taskRepository.countOverdueByAssignee(tenant.getId());
        for (Object[] row : rows) {
          java.util.UUID userId = (java.util.UUID) row[0];
          long count = ((Number) row[1]).longValue();
          if (count <= 0) continue;

          User user = userRepository.findById(userId).orElse(null);
          if (user == null || user.getEmail() == null || user.getEmail().isBlank()) continue;

          List<Task> overdue =
              taskRepository
                  .findByTenantIdAndAssignedUserIdAndStatusAndDeletedAtIsNullOrderByDueByAsc(
                      tenant.getId(), userId, TaskStatus.overdue);
          if (overdue.isEmpty()) continue;

          String topList = buildTopOverdueHtml(overdue);

          Map<String, String> vars = new HashMap<>();
          vars.put("userName", user.getFullName() != null ? user.getFullName() : "there");
          vars.put("overdueCount", String.valueOf(count));
          vars.put("plural", count == 1 ? "" : "s");
          vars.put("topOverdueList", topList);

          emailService.sendTemplated(
              tenant.getId(), "task_overdue_reminder", user.getEmail(), vars, null, userId);
          totalSent++;
        }
      } catch (Exception e) {
        log.warn("Overdue digest failed for tenant {}: {}", tenant.getId(), e.getMessage());
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (totalSent > 0) {
      log.info("Sent {} overdue task digest email(s)", totalSent);
    }
  }

  private String buildTopOverdueHtml(List<Task> overdue) {
    StringBuilder sb = new StringBuilder();
    int shown = 0;
    for (Task t : overdue) {
      if (shown >= 5) break;
      Lead lead = leadRepository.findById(t.getLeadId()).orElse(null);
      String leadName = lead != null ? lead.getFullName() : "Lead";
      long daysOverdue = Duration.between(t.getDueBy(), Instant.now()).toDays();
      String due = daysOverdue <= 0 ? "due today" : daysOverdue + " day" + (daysOverdue == 1 ? "" : "s") + " overdue";
      sb.append("&bull; <strong>")
          .append(escape(leadName))
          .append("</strong> &mdash; ")
          .append(escape(t.getTitle()))
          .append(" <span style=\"color:#dc2626;\">(")
          .append(due)
          .append(")</span><br/>");
      shown++;
    }
    int remaining = overdue.size() - shown;
    if (remaining > 0) {
      sb.append("<span style=\"color:#6b7280;font-size:13px;\">…and ")
          .append(remaining)
          .append(" more</span>");
    }
    return sb.toString();
  }

  private String escape(String s) {
    if (s == null) return "";
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
  }
}
