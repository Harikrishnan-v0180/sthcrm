package in.thebotcompany.sthcrm.telephony.controller;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.telephony.dto.TelephonyWebhookEvent;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/webhooks/telephony")
@Tag(name = "Telephony Webhooks", description = "Telephony provider callback endpoints")
@SystemBoundary
public class TelephonyWebhookController {

  private static final Logger log = LoggerFactory.getLogger(TelephonyWebhookController.class);

  private final RabbitTemplate rabbitTemplate;

  public TelephonyWebhookController(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  @PostMapping("/exotel/status")
  @Operation(summary = "Receive call status webhook from Exotel")
  public ResponseEntity<Map<String, String>> receiveStatusWebhook(
      @RequestBody Map<String, String> payload) {
    String providerCallId = payload.getOrDefault("CallSid", payload.get("providerCallId"));
    String eventType = payload.getOrDefault("Status", payload.get("eventType"));

    log.info("Telephony status webhook received: providerCallId={}, eventType={}",
        providerCallId, eventType);

    TelephonyWebhookEvent event =
        new TelephonyWebhookEvent(null, providerCallId, eventType, null, null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.TELEPHONY_EXCHANGE, RabbitMQConfig.TELEPHONY_ROUTING_KEY, event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }

  @PostMapping("/exotel/recording")
  @Operation(summary = "Receive recording webhook from Exotel")
  public ResponseEntity<Map<String, String>> receiveRecordingWebhook(
      @RequestBody Map<String, String> payload) {
    String providerCallId = payload.getOrDefault("CallSid", payload.get("providerCallId"));
    String recordingUrl = payload.getOrDefault("RecordingUrl", payload.get("recordingUrl"));

    log.info("Telephony recording webhook received: providerCallId={}", providerCallId);

    TelephonyWebhookEvent event =
        new TelephonyWebhookEvent(null, providerCallId, "recording", recordingUrl, null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.TELEPHONY_EXCHANGE, RabbitMQConfig.TELEPHONY_ROUTING_KEY, event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }
}
