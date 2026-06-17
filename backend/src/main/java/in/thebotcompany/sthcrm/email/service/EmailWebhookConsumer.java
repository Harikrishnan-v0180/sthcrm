package in.thebotcompany.sthcrm.email.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.email.dto.EmailWebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class EmailWebhookConsumer {

  private static final Logger log = LoggerFactory.getLogger(EmailWebhookConsumer.class);

  private final EmailService emailService;

  public EmailWebhookConsumer(EmailService emailService) {
    this.emailService = emailService;
  }

  @RabbitListener(queues = RabbitMQConfig.EMAIL_WEBHOOK_QUEUE)
  public void processWebhookEvent(EmailWebhookEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }

      emailService.processWebhookStatus(event);
    } catch (Exception e) {
      log.error(
          "Failed to process email webhook event: providerMessageId={}, eventType={}",
          event.providerMessageId(),
          event.eventType(),
          e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
