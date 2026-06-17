package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class WhatsAppSendConsumer {

  private static final Logger log = LoggerFactory.getLogger(WhatsAppSendConsumer.class);

  private final WhatsAppService whatsAppService;

  public WhatsAppSendConsumer(WhatsAppService whatsAppService) {
    this.whatsAppService = whatsAppService;
  }

  @RabbitListener(queues = RabbitMQConfig.WHATSAPP_SEND_QUEUE)
  public void processSendMessage(SendMessageRequest request) {
    try {
      // Campaign messages include tenantId context via the request
      // The caller sets tenant context before publishing
      whatsAppService.sendMessage(request, null);
    } catch (Exception e) {
      log.error(
          "Failed to send WhatsApp campaign message to {}: {}",
          request.customerPhone(),
          e.getMessage(),
          e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
