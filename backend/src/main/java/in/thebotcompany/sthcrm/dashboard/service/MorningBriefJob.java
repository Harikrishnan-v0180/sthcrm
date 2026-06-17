package in.thebotcompany.sthcrm.dashboard.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@SystemBoundary
public class MorningBriefJob {

  private static final Logger log = LoggerFactory.getLogger(MorningBriefJob.class);

  private static final List<UserRole> SALES_ROLES =
      List.of(UserRole.SALES_EXECUTIVE, UserRole.TEAM_LEAD);

  private final TenantRepository tenantRepository;
  private final UserRepository userRepository;
  private final MorningBriefService morningBriefService;

  public MorningBriefJob(
      TenantRepository tenantRepository,
      UserRepository userRepository,
      MorningBriefService morningBriefService) {
    this.tenantRepository = tenantRepository;
    this.userRepository = userRepository;
    this.morningBriefService = morningBriefService;
  }

  @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Kolkata")
  public void generateMorningBriefs() {
    List<Tenant> tenants = tenantRepository.findAll();
    int totalBriefs = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        List<User> salesUsers =
            userRepository.findActiveByTenantIdAndRoleIn(tenant.getId(), SALES_ROLES);

        for (User user : salesUsers) {
          try {
            morningBriefService.computeBrief(user.getId(), tenant.getId());
            totalBriefs++;
          } catch (Exception e) {
            log.error(
                "Failed to generate morning brief for user {} in tenant {}",
                user.getId(),
                tenant.getId(),
                e);
          }
        }
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (totalBriefs > 0) {
      log.info(
          "Morning brief generation complete: {} briefs across {} tenants",
          totalBriefs,
          tenants.size());
    }
  }
}
