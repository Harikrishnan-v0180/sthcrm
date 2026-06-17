package in.thebotcompany.sthcrm.visits.service;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@SystemBoundary
public class VisitFollowupNudgeJob {

  private static final Logger log = LoggerFactory.getLogger(VisitFollowupNudgeJob.class);
  private static final Duration FOLLOWUP_WINDOW = Duration.ofHours(4);

  private final TenantRepository tenantRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final LeadRepository leadRepository;
  private final NudgeService nudgeService;

  public VisitFollowupNudgeJob(
      TenantRepository tenantRepository,
      SiteVisitRepository siteVisitRepository,
      LeadRepository leadRepository,
      NudgeService nudgeService) {
    this.tenantRepository = tenantRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.leadRepository = leadRepository;
    this.nudgeService = nudgeService;
  }

  @Scheduled(cron = "0 */30 * * * *")
  public void checkVisitsWithoutFollowup() {
    List<Tenant> tenants = tenantRepository.findAll();
    int nudgeCount = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        Instant now = Instant.now();
        Instant completedBefore = now.minus(FOLLOWUP_WINDOW);
        Instant completedAfter = completedBefore.minus(Duration.ofHours(20));

        List<SiteVisit> visits =
            siteVisitRepository.findCompletedWithoutFollowup(
                tenant.getId(), completedAfter, completedBefore);

        for (SiteVisit visit : visits) {
          try {
            String leadName = resolveLeadName(visit.getLeadId());
            long hoursAgo =
                Duration.between(visit.getCompletedAt(), now).toHours();

            nudgeService.createNudge(
                tenant.getId(),
                visit.getAssignedExecutiveUserId(),
                NotificationType.NUDGE_VISIT_NO_FOLLOWUP,
                "No follow-up after site visit",
                "Visit with "
                    + leadName
                    + " completed "
                    + hoursAgo
                    + "h ago \u2014 create a follow-up task",
                "lead",
                visit.getLeadId());
            nudgeCount++;
          } catch (Exception e) {
            log.error(
                "Failed to create visit follow-up nudge for visit {}", visit.getId(), e);
          }
        }
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (nudgeCount > 0) {
      log.info("Visit follow-up nudge check complete: {} nudges created", nudgeCount);
    }
  }

  private String resolveLeadName(java.util.UUID leadId) {
    return leadRepository.findById(leadId).map(Lead::getFullName).orElse("Unknown Lead");
  }
}
