package in.thebotcompany.sthcrm.whatsapp.controller;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppWebhookEvent;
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
@RequestMapping("/api/v1/webhooks/whatsapp")
@Tag(name = "WhatsApp Webhooks", description = "WhatsApp provider callback endpoints")
@SystemBoundary
public class WhatsAppWebhookController {

  private static final Logger log = LoggerFactory.getLogger(WhatsAppWebhookController.class);

  private final RabbitTemplate rabbitTemplate;

  public WhatsAppWebhookController(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  @PostMapping("/status")
  @Operation(summary = "Receive message delivery status webhook")
  public ResponseEntity<Map<String, String>> receiveStatusWebhook(
      @RequestBody Map<String, String> payload) {
    String providerMessageId = payload.get("providerMessageId");
    String eventType = payload.get("eventType");

    log.info(
        "WhatsApp status webhook received: providerMessageId={}, eventType={}",
        providerMessageId,
        eventType);

    WhatsAppWebhookEvent event =
        new WhatsAppWebhookEvent(
            null, providerMessageId, eventType, payload.get("payload"), null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE,
        RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY,
        event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }

  @PostMapping("/inbound")
  @Operation(summary = "Receive inbound WhatsApp message webhook")
  public ResponseEntity<Map<String, String>> receiveInboundWebhook(
      @RequestBody Map<String, String> payload) {
    String fromPhone = payload.get("fromPhone");
    String content = payload.get("content");

    log.info("WhatsApp inbound webhook received: fromPhone={}", fromPhone);

    WhatsAppWebhookEvent event =
        new WhatsAppWebhookEvent(null, fromPhone, "inbound", content, null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE,
        RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY,
        event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }

  /**
   * AiSensy-specific inbound adapter. AiSensy posts a payload roughly shaped
   * like the Meta Cloud API webhook (a different field layout than our
   * canonical /inbound endpoint), so we map it here and republish in the
   * canonical form. Configure this URL in the AiSensy dashboard under
   * Webhooks → Incoming Messages.
   *
   * <p>Accepts both flat keys ({@code from}, {@code text}) and Meta-shaped
   * nested keys ({@code messages[].text.body}) — whichever AiSensy emits.
   */
  @PostMapping("/aisensy")
  @Operation(summary = "AiSensy inbound webhook (translates to canonical form)")
  public ResponseEntity<Map<String, String>> receiveAiSensyInbound(
      @RequestBody Map<String, Object> payload) {
    String from = extractFrom(payload);
    String text = extractText(payload);

    if (from == null || text == null) {
      log.warn("AiSensy webhook: could not extract from/text — payload keys: {}", payload.keySet());
      return ResponseEntity.ok(Map.of("status", "ignored", "reason", "missing_fields"));
    }

    String normalisedPhone = from.startsWith("+") ? from : "+" + from;
    log.info("AiSensy inbound: from={} preview={}",
        normalisedPhone, text.length() > 60 ? text.substring(0, 60) + "…" : text);

    WhatsAppWebhookEvent event =
        new WhatsAppWebhookEvent(null, normalisedPhone, "inbound", text, null);

    rabbitTemplate.convertAndSend(
        RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE,
        RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY,
        event);

    return ResponseEntity.ok(Map.of("status", "accepted"));
  }

  @SuppressWarnings("unchecked")
  private static String extractFrom(Map<String, Object> payload) {
    Object direct = payload.get("from");
    if (direct instanceof String s && !s.isBlank()) return s;
    direct = payload.get("waNumber");
    if (direct instanceof String s && !s.isBlank()) return s;
    // Meta-shaped: { messages: [ { from: "..." } ] }
    Object messages = payload.get("messages");
    if (messages instanceof java.util.List<?> list && !list.isEmpty()
        && list.get(0) instanceof Map<?, ?> first) {
      Object f = ((Map<String, Object>) first).get("from");
      if (f instanceof String s && !s.isBlank()) return s;
    }
    return null;
  }

  @SuppressWarnings("unchecked")
  private static String extractText(Map<String, Object> payload) {
    Object direct = payload.get("text");
    if (direct instanceof String s && !s.isBlank()) return s;
    if (direct instanceof Map<?, ?> m) {
      Object body = ((Map<String, Object>) m).get("body");
      if (body instanceof String s && !s.isBlank()) return s;
    }
    Object messages = payload.get("messages");
    if (messages instanceof java.util.List<?> list && !list.isEmpty()
        && list.get(0) instanceof Map<?, ?> first) {
      Object t = ((Map<String, Object>) first).get("text");
      if (t instanceof Map<?, ?> tm) {
        Object body = ((Map<String, Object>) tm).get("body");
        if (body instanceof String s && !s.isBlank()) return s;
      }
      if (t instanceof String s && !s.isBlank()) return s;
    }
    Object body = payload.get("message");
    if (body instanceof String s && !s.isBlank()) return s;
    return null;
  }
}
