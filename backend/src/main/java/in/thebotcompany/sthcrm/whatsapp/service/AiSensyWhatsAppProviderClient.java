package in.thebotcompany.sthcrm.whatsapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageResult;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppProvider;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "app.whatsapp.provider", havingValue = "aisensy")
public class AiSensyWhatsAppProviderClient implements WhatsAppProviderClient {

  private static final Logger log = LoggerFactory.getLogger(AiSensyWhatsAppProviderClient.class);

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String apiKey;

  public AiSensyWhatsAppProviderClient(
      @Value("${app.whatsapp.aisensy.api-key}") String apiKey,
      @Value("${app.whatsapp.aisensy.partner-id}") String partnerId,
      ObjectMapper objectMapper) {
    this.apiKey = apiKey;
    this.objectMapper = objectMapper;

    this.restClient = RestClient.builder().baseUrl("https://backend.aisensy.com").build();

    log.info("AiSensy WhatsApp provider initialized (partnerId={})", partnerId);
  }

  @Override
  public SendMessageResult sendMessage(
      String toPhone,
      String content,
      WhatsAppMessageType messageType,
      String templateName,
      String templateVariablesJson,
      String mediaUrl) {
    try {
      if (messageType == WhatsAppMessageType.template) {
        return sendTemplateMessage(toPhone, templateName, templateVariablesJson, mediaUrl);
      } else {
        return sendSessionMessage(toPhone, content, mediaUrl);
      }
    } catch (WhatsAppException e) {
      throw e;
    } catch (Exception e) {
      log.error("AiSensy message failed to {}: {}", toPhone, e.getMessage());
      throw new WhatsAppException(
          "Failed to send WhatsApp message via AiSensy: " + e.getMessage(),
          HttpStatus.BAD_GATEWAY);
    }
  }

  private SendMessageResult sendTemplateMessage(
      String toPhone, String templateName, String templateVariablesJson, String mediaUrl) {
    try {
      Map<String, Object> body = new HashMap<>();
      body.put("apiKey", apiKey);
      body.put("campaignName", templateName);
      body.put("destination", toPhone);
      // userName + source are required by AiSensy's v2 API. Without them
      // the server returns "No shop provided" / 400. userName is the
      // contact label shown in their dashboard; source is for attribution
      // analytics. We can't yet pass the actual lead name through (caller
      // would need to thread it), so STH Lead is a safe default.
      body.put("userName", "STH Lead");
      body.put("source", "STH-CRM");

      List<String> templateParams = new ArrayList<>();
      if (templateVariablesJson != null && !templateVariablesJson.isBlank()) {
        JsonNode vars = objectMapper.readTree(templateVariablesJson);
        if (vars.isArray()) {
          for (JsonNode v : vars) {
            templateParams.add(v.asText());
          }
        }
      }
      body.put("templateParams", templateParams);

      if (mediaUrl != null && !mediaUrl.isBlank()) {
        body.put("media", Map.of("url", mediaUrl, "filename", "document"));
      }

      String responseBody =
          restClient
              .post()
              .uri("/campaign/t1/api/v2")
              .contentType(MediaType.APPLICATION_JSON)
              .body(body)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      String messageId =
          root.path("data").path("messageId").asText(root.path("messageId").asText(""));

      log.info(
          "AiSensy template message sent to {}, template={}, messageId={}",
          toPhone,
          templateName,
          messageId);
      return new SendMessageResult(messageId, true, "Template message sent successfully");

    } catch (Exception e) {
      log.error("AiSensy template message failed to {}: {}", toPhone, e.getMessage());
      throw new WhatsAppException(
          "Failed to send template message via AiSensy: " + e.getMessage(),
          HttpStatus.BAD_GATEWAY);
    }
  }

  private SendMessageResult sendSessionMessage(String toPhone, String content, String mediaUrl) {
    try {
      Map<String, Object> body = new HashMap<>();
      body.put("apiKey", apiKey);
      body.put("destination", toPhone);
      body.put("userName", "STH Lead");
      body.put("source", "STH-CRM");
      body.put("message", content);
      body.put("type", "text");

      if (mediaUrl != null && !mediaUrl.isBlank()) {
        body.put("type", "media");
        body.put("media_url", mediaUrl);
      }

      String responseBody =
          restClient
              .post()
              .uri("/direct/t1/api/v2")
              .contentType(MediaType.APPLICATION_JSON)
              .body(body)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      String messageId =
          root.path("data").path("messageId").asText(root.path("messageId").asText(""));

      log.info("AiSensy session message sent to {}, messageId={}", toPhone, messageId);
      return new SendMessageResult(messageId, true, "Session message sent successfully");

    } catch (Exception e) {
      String msg = e.getMessage() == null ? "" : e.getMessage();
      log.error("AiSensy session message failed to {}: {}", toPhone, msg);
      // AiSensy returns "No shop provided" when the API key's plan tier
      // doesn't include the Direct API (free-form session messages are a
      // Pro/Enterprise feature). Translate that to something a user can act on.
      if (msg.contains("No shop provided")) {
        throw new WhatsAppException(
            "PLAN_LIMIT: Free-form messaging requires AiSensy Pro. Use an approved template"
                + " from the Bulk Message page, or reply via AiSensy's own chat UI.",
            HttpStatus.BAD_GATEWAY);
      }
      throw new WhatsAppException(
          "Failed to send session message via AiSensy: " + msg, HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public WhatsAppProvider getProvider() {
    return WhatsAppProvider.aisensy;
  }
}
