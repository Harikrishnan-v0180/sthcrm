package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@SystemBoundary
public class StaleLeadNudgeJob {

  private static final Logger log = LoggerFactory.getLogger(StaleLeadNudgeJob.class);
  private static final int STALE_DAYS = 7;
  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy");

  private static final List<UserRole> SALES_ROLES =
      List.of(UserRole.SALES_EXECUTIVE, UserRole.TEAM_LEAD);

  private final TenantRepository tenantRepository;
  private final UserRepository userRepository;
  private final LeadRepository leadRepository;
  private final NudgeService nudgeService;

  public StaleLeadNudgeJob(
      TenantRepository tenantRepository,
      UserRepository userRepository,
      LeadRepository leadRepository,
      NudgeService nudgeService) {
    this.tenantRepository = tenantRepository;
    this.userRepository = userRepository;
    this.leadRepository = leadRepository;
    this.nudgeService = nudgeService;
  }

  @Scheduled(cron = "0 0 9 * * *", zone = "Asia/Kolkata")
  public void checkStaleLeads() {
    List<Tenant> tenants = tenantRepository.findAll();
    int nudgeCount = 0;

    Instant staleSince = Instant.now().minus(STALE_DAYS, ChronoUnit.DAYS);

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        List<User> salesUsers =
            userRepository.findActiveByTenantIdAndRoleIn(tenant.getId(), SALES_ROLES);

        for (User user : salesUsers) {
          try {
            List<Lead> staleLeads =
                leadRepository.findStaleLeads(tenant.getId(), user.getId(), staleSince);

            for (Lead lead : staleLeads) {
              LocalDate lastUpdate =
                  lead.getUpdatedAt().atZone(IST).toLocalDate();

              nudgeService.createNudge(
                  tenant.getId(),
                  user.getId(),
                  NotificationType.NUDGE_STALE_LEAD,
                  "Lead going cold \u2014 no activity in 7 days",
                  lead.getFullName()
                      + " hasn't been updated since "
                      + lastUpdate.format(DATE_FMT),
                  "lead",
                  lead.getId());
              nudgeCount++;
            }
          } catch (Exception e) {
            log.error(
                "Failed to check stale leads for user {} in tenant {}",
                user.getId(),
                tenant.getId(),
                e);
          }
        }
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (nudgeCount > 0) {
      log.info("Stale lead nudge check complete: {} nudges created", nudgeCount);
    }
  }
}
