package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
@SystemBoundary
public class LeadScoringConsumer {

  private static final Logger log = LoggerFactory.getLogger(LeadScoringConsumer.class);

  private final LeadScoringService scoringService;

  public LeadScoringConsumer(LeadScoringService scoringService) {
    this.scoringService = scoringService;
  }

  @RabbitListener(queues = RabbitMQConfig.LEAD_SCORING_QUEUE)
  public void onScoringEvent(LeadScoringEvent event) {
    try {
      TenantContextHolder.setTenantId(event.tenantId());
      scoringService.calculateAndSave(event.leadId(), event.tenantId());
      log.debug("Scored lead {} trigger={}", event.leadId(), event.trigger());
    } catch (Exception e) {
      log.error("Failed to score lead {} trigger={}", event.leadId(), event.trigger(), e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
