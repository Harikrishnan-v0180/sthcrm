package in.thebotcompany.sthcrm.ai.kb.service;

import in.thebotcompany.sthcrm.ai.kb.dto.KbIndexingEvent;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class KbIndexingConsumer {

  private static final Logger log = LoggerFactory.getLogger(KbIndexingConsumer.class);

  private final KbIndexingService kbIndexingService;

  public KbIndexingConsumer(KbIndexingService kbIndexingService) {
    this.kbIndexingService = kbIndexingService;
  }

  @RabbitListener(queues = RabbitMQConfig.KB_INDEXING_QUEUE)
  public void processIndexing(KbIndexingEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }
      kbIndexingService.indexDocument(event.documentId(), event.tenantId());
    } catch (Exception e) {
      log.error(
          "Failed to index document documentId={}: {}",
          event.documentId(),
          e.getMessage());
    } finally {
      TenantContextHolder.clear();
    }
  }
}
