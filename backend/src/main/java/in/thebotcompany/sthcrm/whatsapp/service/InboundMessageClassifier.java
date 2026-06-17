package in.thebotcompany.sthcrm.whatsapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Classifies inbound WhatsApp messages with Claude. Returns the intent plus a
 * one-line suggested reply the executive can send verbatim. Runs synchronously
 * inside the webhook consumer's transaction — Claude's median latency is well
 * under the queue's redelivery timeout, and a same-row UPDATE on each save
 * would otherwise duplicate work.
 *
 * <p>Falls back silently to (intent=null, reply=null) on any API or parse
 * error so a bad classification never blocks the message itself from being
 * persisted.
 */
@Service
public class InboundMessageClassifier {

  private static final Logger log = LoggerFactory.getLogger(InboundMessageClassifier.class);

  private static final String SYSTEM_PROMPT =
      """
      You triage inbound WhatsApp replies for an Indian real-estate sales CRM.
      The lead was contacted earlier; they have now replied.

      Classify the reply into exactly one intent:
        - interested           (positive, wants to engage further)
        - pricing_query        (asking price / EMI / down-payment / discount)
        - site_visit_request   (wants to visit, asks for slot / directions)
        - brochure_request     (asks for floor plan / brochure / project details)
        - callback_request     (asks the executive to call them back)
        - unsubscribe          (STOP, unsubscribe, "don't message", remove)
        - other                (anything else, including unclear / off-topic)

      Then draft a short reply (under 200 chars, no emojis) the executive can
      send. For unsubscribe, return empty string for reply.

      Return ONLY valid JSON of the form:
      {"intent":"<one of the above>","suggestedReply":"<draft text>"}
      No markdown, no explanation.""";

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String model;
  private final boolean enabled;

  public InboundMessageClassifier(
      @Value("${app.ai.llm.provider:mock}") String provider,
      @Value("${app.ai.llm.anthropic.api-key:}") String apiKey,
      @Value("${app.ai.llm.anthropic.model:claude-haiku-4-5-20251001}") String model,
      ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.model = model;
    this.enabled = "anthropic".equals(provider) && apiKey != null && !apiKey.isBlank();

    if (enabled) {
      this.restClient =
          RestClient.builder()
              .baseUrl("https://api.anthropic.com")
              .defaultHeader("x-api-key", apiKey)
              .defaultHeader("anthropic-version", "2023-06-01")
              .build();
      log.info("InboundMessageClassifier initialized (model={})", model);
    } else {
      this.restClient = null;
      log.info("InboundMessageClassifier disabled — LLM provider is '{}'", provider);
    }
  }

  /** Returns (intent, suggestedReply). Both null if classification failed or disabled. */
  public Classification classify(String messageText, String leadName, String projectName) {
    if (!enabled || messageText == null || messageText.isBlank()) {
      return new Classification(null, null);
    }
    try {
      String context =
          "Lead: " + (leadName == null ? "Unknown" : leadName)
              + (projectName == null ? "" : " · Project: " + projectName)
              + "\n\nTheir reply:\n" + messageText;

      Map<String, Object> body =
          Map.of(
              "model", model,
              "max_tokens", 256,
              "system", SYSTEM_PROMPT,
              "messages", List.of(Map.of("role", "user", "content", context)));

      String response =
          restClient
              .post()
              .uri("/v1/messages")
              .header("content-type", "application/json")
              .body(body)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(response);
      String text = root.path("content").path(0).path("text").asText("");
      // Strip code fences if Claude wraps the JSON.
      String trimmed = text.trim();
      if (trimmed.startsWith("```")) {
        int firstNewline = trimmed.indexOf('\n');
        int lastFence = trimmed.lastIndexOf("```");
        if (firstNewline > 0 && lastFence > firstNewline) {
          trimmed = trimmed.substring(firstNewline + 1, lastFence).trim();
        }
      }
      JsonNode parsed = objectMapper.readTree(trimmed);
      String intent = parsed.path("intent").asText(null);
      String reply = parsed.path("suggestedReply").asText(null);
      if (reply != null && reply.isBlank()) reply = null;
      return new Classification(intent, reply);
    } catch (Exception e) {
      log.warn("Inbound classification failed: {}", e.getMessage());
      return new Classification(null, null);
    }
  }

  public record Classification(String intent, String suggestedReply) {}
}
