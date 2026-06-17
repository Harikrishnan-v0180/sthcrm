package in.thebotcompany.sthcrm.email.controller;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.email.dto.EmailWebhookEvent;
import in.thebotcompany.sthcrm.email.service.EmailService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/webhooks/email")
@Tag(name = "Email Tracking", description = "Email open/click tracking and provider webhooks")
@SystemBoundary
public class EmailTrackingController {

  private static final Logger log = LoggerFactory.getLogger(EmailTrackingController.class);

  // 1x1 transparent GIF (43 bytes)
  private static final byte[] TRACKING_PIXEL = {
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00,
    (byte) 0x80, 0x00, 0x00, (byte) 0xff, (byte) 0xff, (byte) 0xff,
    0x00, 0x00, 0x00, 0x21, (byte) 0xf9, 0x04, 0x01, 0x00, 0x00,
    0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01,
    0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b
  };

  private final EmailService emailService;
  private final RabbitTemplate rabbitTemplate;

  public EmailTrackingController(EmailService emailService, RabbitTemplate rabbitTemplate) {
    this.emailService = emailService;
    this.rabbitTemplate = rabbitTemplate;
  }

  @GetMapping("/pixel/{emailId}")
  @Operation(summary = "Tracking pixel endpoint — records email open")
  public ResponseEntity<byte[]> trackPixel(@PathVariable UUID emailId) {
    try {
      emailService.trackOpen(emailId);
    } catch (Exception e) {
      log.warn("Failed to track email open for {}: {}", emailId, e.getMessage());
    }

    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_GIF)
        .header(HttpHeaders.CACHE_CONTROL, "no-store, no-cache, must-revalidate")
        .header(HttpHeaders.PRAGMA, "no-cache")
        .body(TRACKING_PIXEL);
  }

  @GetMapping("/click/{emailId}")
  @Operation(summary = "Click tracking endpoint — records click and redirects")
  public ResponseEntity<Void> trackClick(
      @PathVariable UUID emailId, @RequestParam String url) {
    try {
      emailService.trackClick(emailId);
    } catch (Exception e) {
      log.warn("Failed to track email click for {}: {}", emailId, e.getMessage());
    }

    return ResponseEntity.status(HttpStatus.FOUND)
        .header(HttpHeaders.LOCATION, url)
        .build();
  }

  @PostMapping("/status")
  @Operation(summary = "Receive delivery status webhook from email provider")
  public ResponseEntity<Map<String, String>> receiveStatusWebhook(
      @RequestBody Map<String, String> payload) {
    String providerMessageId = payload.get("providerMessageId");
    String eventType = payload.get("eventType");

    log.info(
        "Email status webhook received: providerMessageId={}, eventType={}",
        providerMessageId,
        eventType);

    EmailWebhookEvent event =
        new EmailWebhookEvent(
            null, providerMessageId, eventType, payload.get("payload"), null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.EMAIL_WEBHOOK_EXCHANGE,
        RabbitMQConfig.EMAIL_WEBHOOK_ROUTING_KEY,
        event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }
}
