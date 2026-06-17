package in.thebotcompany.sthcrm.telephony.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.telephony.dto.TelephonyWebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class TelephonyWebhookConsumer {

  private static final Logger log = LoggerFactory.getLogger(TelephonyWebhookConsumer.class);

  private final TelephonyService telephonyService;

  public TelephonyWebhookConsumer(TelephonyService telephonyService) {
    this.telephonyService = telephonyService;
  }

  @RabbitListener(queues = RabbitMQConfig.TELEPHONY_QUEUE)
  public void processWebhookEvent(TelephonyWebhookEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }

      if ("recording".equals(event.eventType())) {
        telephonyService.processWebhookRecording(event);
      } else {
        telephonyService.processWebhookStatus(event);
      }
    } catch (Exception e) {
      log.error(
          "Failed to process telephony webhook event: providerCallId={}, eventType={}",
          event.providerCallId(),
          event.eventType(),
          e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
