package in.thebotcompany.sthcrm.sources.service;

import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.entity.RawLeadIntake;
import in.thebotcompany.sthcrm.sources.repo.RawLeadIntakeRepository;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WebhookIntakeService {

  private static final Logger log = LoggerFactory.getLogger(WebhookIntakeService.class);

  private final SourceService sourceService;
  private final RawLeadIntakeRepository intakeRepository;
  private final RabbitTemplate rabbitTemplate;

  public WebhookIntakeService(
      SourceService sourceService,
      RawLeadIntakeRepository intakeRepository,
      RabbitTemplate rabbitTemplate) {
    this.sourceService = sourceService;
    this.intakeRepository = intakeRepository;
    this.rabbitTemplate = rabbitTemplate;
  }

  @Transactional
  public UUID ingestWebhook(UUID sourceToken, String rawPayload) {
    LeadSource source = sourceService.findByWebhookToken(sourceToken);
    if (source == null || !source.isActive()) {
      throw new SourceException("Source not found or inactive", HttpStatus.NOT_FOUND);
    }

    RawLeadIntake intake = new RawLeadIntake();
    intake.setSourceId(source.getId());
    intake.setRawPayloadJson(rawPayload);
    intake = intakeRepository.save(intake);

    Map<String, String> message =
        Map.of(
            "intakeId", intake.getId().toString(),
            "sourceId", source.getId().toString(),
            "tenantId", source.getTenantId().toString());

    // Best-effort publish — the intake row is what guarantees we don't drop
    // a webhook payload. A broker outage shouldn't 500 the caller; the row
    // can be replayed by a maintenance job once the broker recovers.
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.LEAD_INTAKE_EXCHANGE, RabbitMQConfig.LEAD_INTAKE_ROUTING_KEY, message);
    } catch (Exception e) {
      log.error("Failed to publish lead-intake event for {}", intake.getId(), e);
    }

    return intake.getId();
  }
}
