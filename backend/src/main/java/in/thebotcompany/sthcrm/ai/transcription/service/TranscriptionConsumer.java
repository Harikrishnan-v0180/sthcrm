package in.thebotcompany.sthcrm.ai.transcription.service;

import in.thebotcompany.sthcrm.ai.dto.TranscriptionEvent;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class TranscriptionConsumer {

  private static final Logger log = LoggerFactory.getLogger(TranscriptionConsumer.class);

  private final TranscriptionService transcriptionService;

  public TranscriptionConsumer(TranscriptionService transcriptionService) {
    this.transcriptionService = transcriptionService;
  }

  @RabbitListener(queues = RabbitMQConfig.TRANSCRIPTION_QUEUE)
  public void processTranscription(TranscriptionEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }
      transcriptionService.processTranscription(event.callLogId(), event.tenantId());
    } catch (Exception e) {
      log.error(
          "Failed to process transcription for callLogId={}: {}",
          event.callLogId(),
          e.getMessage());
    } finally {
      TenantContextHolder.clear();
    }
  }
}
