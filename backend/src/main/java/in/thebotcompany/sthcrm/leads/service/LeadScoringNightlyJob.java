package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@SystemBoundary
public class LeadScoringNightlyJob {

  private static final Logger log = LoggerFactory.getLogger(LeadScoringNightlyJob.class);

  private final TenantRepository tenantRepository;
  private final LeadRepository leadRepository;
  private final LeadScoringService scoringService;

  public LeadScoringNightlyJob(
      TenantRepository tenantRepository,
      LeadRepository leadRepository,
      LeadScoringService scoringService) {
    this.tenantRepository = tenantRepository;
    this.leadRepository = leadRepository;
    this.scoringService = scoringService;
  }

  @Scheduled(cron = "0 0 2 * * *")
  public void recalculateAllScores() {
    List<Tenant> tenants = tenantRepository.findAll();
    int totalScored = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());

        List<Lead> activeLeads = leadRepository.findActiveByTenantId(tenant.getId());

        for (Lead lead : activeLeads) {
          try {
            scoringService.calculateAndSave(lead.getId(), tenant.getId());
            totalScored++;
          } catch (Exception e) {
            log.error("Nightly scoring failed for lead {}", lead.getId(), e);
          }
        }
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (totalScored > 0) {
      log.info(
          "Nightly scoring complete: scored {} leads across {} tenants",
          totalScored,
          tenants.size());
    }
  }
}
