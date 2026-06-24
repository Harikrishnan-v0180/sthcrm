package in.thebotcompany.p2crm.ai.transcription.service;

import in.thebotcompany.p2crm.ai.dto.AnalysisEvent;
import in.thebotcompany.p2crm.ai.dto.TranscriptionEvent;
import in.thebotcompany.p2crm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
public class TranscriptionEventPublisher {

  private static final Logger log = LoggerFactory.getLogger(TranscriptionEventPublisher.class);

  private final RabbitTemplate rabbitTemplate;

  public TranscriptionEventPublisher(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  public void publishTranscriptionRequest(TranscriptionEvent event) {
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.TRANSCRIPTION_EXCHANGE,
          RabbitMQConfig.TRANSCRIPTION_ROUTING_KEY,
          event);
      log.info("Published transcription request for callLogId={}", event.callLogId());
    } catch (Exception e) {
      log.error(
          "Failed to publish transcription event for callLogId={}", event.callLogId(), e);
    }
  }

  public void publishAnalysisRequest(AnalysisEvent event) {
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.ANALYSIS_EXCHANGE, RabbitMQConfig.ANALYSIS_ROUTING_KEY, event);
      log.info("Published analysis request for callLogId={}", event.callLogId());
    } catch (Exception e) {
      log.error("Failed to publish analysis event for callLogId={}", event.callLogId(), e);
    }
  }
}
