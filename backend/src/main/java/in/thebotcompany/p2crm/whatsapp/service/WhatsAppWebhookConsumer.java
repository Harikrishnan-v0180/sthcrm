package in.thebotcompany.p2crm.whatsapp.service;

import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.config.RabbitMQConfig;
import in.thebotcompany.p2crm.whatsapp.dto.WhatsAppWebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class WhatsAppWebhookConsumer {

  private static final Logger log = LoggerFactory.getLogger(WhatsAppWebhookConsumer.class);

  private final WhatsAppService whatsAppService;

  public WhatsAppWebhookConsumer(WhatsAppService whatsAppService) {
    this.whatsAppService = whatsAppService;
  }

  @RabbitListener(queues = RabbitMQConfig.WHATSAPP_WEBHOOK_QUEUE)
  public void processWebhookEvent(WhatsAppWebhookEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }

      if ("inbound".equals(event.eventType())) {
        whatsAppService.processWebhookInbound(event);
      } else {
        whatsAppService.processWebhookStatus(event);
      }
    } catch (Exception e) {
      log.error(
          "Failed to process WhatsApp webhook event: providerMessageId={}, eventType={}",
          event.providerMessageId(),
          event.eventType(),
          e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
