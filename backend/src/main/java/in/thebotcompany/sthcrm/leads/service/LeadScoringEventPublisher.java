package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
public class LeadScoringEventPublisher {

  private static final Logger log = LoggerFactory.getLogger(LeadScoringEventPublisher.class);

  private final RabbitTemplate rabbitTemplate;

  public LeadScoringEventPublisher(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  public void publish(LeadScoringEvent event) {
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.LEAD_SCORING_EXCHANGE,
          RabbitMQConfig.LEAD_SCORING_ROUTING_KEY,
          event);
    } catch (Exception e) {
      log.error("Failed to publish scoring event for lead {}", event.leadId(), e);
    }
  }
}
