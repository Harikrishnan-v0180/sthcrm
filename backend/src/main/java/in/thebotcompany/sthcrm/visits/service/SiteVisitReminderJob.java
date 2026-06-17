package in.thebotcompany.sthcrm.visits.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.email.service.EmailService;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.SiteVisitReminder;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitReminderRepository;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class SiteVisitReminderJob {

  private static final Logger log = LoggerFactory.getLogger(SiteVisitReminderJob.class);

  private static final DateTimeFormatter VISIT_DATE_FMT =
      DateTimeFormatter.ofPattern("EEE, dd MMM yyyy").withZone(ZoneId.of("Asia/Kolkata"));
  private static final DateTimeFormatter VISIT_TIME_FMT =
      DateTimeFormatter.ofPattern("hh:mm a 'IST'").withZone(ZoneId.of("Asia/Kolkata"));

  private final SiteVisitReminderRepository reminderRepository;
  private final SiteVisitRepository visitRepository;
  private final LeadRepository leadRepository;
  private final ProjectRepository projectRepository;
  private final UserRepository userRepository;
  private final EmailService emailService;

  public SiteVisitReminderJob(
      SiteVisitReminderRepository reminderRepository,
      SiteVisitRepository visitRepository,
      LeadRepository leadRepository,
      ProjectRepository projectRepository,
      UserRepository userRepository,
      EmailService emailService) {
    this.reminderRepository = reminderRepository;
    this.visitRepository = visitRepository;
    this.leadRepository = leadRepository;
    this.projectRepository = projectRepository;
    this.userRepository = userRepository;
    this.emailService = emailService;
  }

  @Scheduled(fixedRate = 60000)
  @Transactional
  public void processReminders() {
    List<SiteVisitReminder> pending =
        reminderRepository.findByStatusAndScheduledAtBefore("pending", Instant.now());

    int emailsSent = 0;
    for (SiteVisitReminder reminder : pending) {
      try {
        if ("email".equals(reminder.getChannel())) {
          if (sendEmailReminder(reminder)) {
            emailsSent++;
          }
        } else {
          // Other channels (WhatsApp, SMS) are dispatched elsewhere — just mark sent.
          log.info(
              "Would send {} reminder to {} for visit {}",
              reminder.getChannel(),
              reminder.getRecipientType(),
              reminder.getSiteVisitId());
        }
        reminder.setStatus("sent");
        reminder.setSentAt(Instant.now());
        reminderRepository.save(reminder);
      } catch (Exception e) {
        log.warn("Reminder {} failed: {}", reminder.getId(), e.getMessage());
        reminder.setStatus("failed");
        reminderRepository.save(reminder);
      }
    }

    if (!pending.isEmpty()) {
      log.info(
          "Processed {} visit reminders ({} email reminders sent)",
          pending.size(),
          emailsSent);
    }
  }

  private boolean sendEmailReminder(SiteVisitReminder reminder) {
    SiteVisit visit = visitRepository.findById(reminder.getSiteVisitId()).orElse(null);
    if (visit == null) {
      log.warn("Email reminder {}: visit no longer exists", reminder.getId());
      return false;
    }
    // Don't email reminders for cancelled / completed visits.
    if (visit.getStatus() != null
        && !"scheduled".equalsIgnoreCase(visit.getStatus().name())
        && !"confirmed".equalsIgnoreCase(visit.getStatus().name())) {
      return false;
    }

    Lead lead = leadRepository.findById(visit.getLeadId()).orElse(null);
    if (lead == null || lead.getEmail() == null || lead.getEmail().isBlank()) {
      return false;
    }

    Project project =
        visit.getProjectId() != null
            ? projectRepository.findById(visit.getProjectId()).orElse(null)
            : null;
    User exec =
        visit.getAssignedExecutiveUserId() != null
            ? userRepository.findById(visit.getAssignedExecutiveUserId()).orElse(null)
            : null;

    Map<String, String> vars = new HashMap<>();
    vars.put("leadName", lead.getFullName());
    vars.put("projectName", project != null ? project.getName() : "our property");
    vars.put("visitDate", VISIT_DATE_FMT.format(visit.getScheduledAt()));
    vars.put("visitTime", VISIT_TIME_FMT.format(visit.getScheduledAt()));
    vars.put(
        "projectAddress",
        project != null && project.getAddress() != null
            ? project.getAddress()
            : (project != null && project.getCity() != null ? project.getCity() : ""));
    vars.put("executiveName", exec != null ? exec.getFullName() : "Our team");
    vars.put("executivePhone", exec != null && exec.getPhone() != null ? exec.getPhone() : "");

    emailService.sendTemplated(
        visit.getTenantId(),
        "site_visit_reminder_24h",
        lead.getEmail(),
        vars,
        lead.getId(),
        visit.getAssignedExecutiveUserId());
    return true;
  }
}
