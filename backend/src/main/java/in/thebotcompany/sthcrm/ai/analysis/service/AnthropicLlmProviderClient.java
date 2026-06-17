package in.thebotcompany.sthcrm.ai.analysis.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import in.thebotcompany.sthcrm.ai.analysis.entity.LlmProvider;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.util.ArrayList;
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
@ConditionalOnProperty(name = "app.ai.llm.provider", havingValue = "anthropic")
public class AnthropicLlmProviderClient implements LlmProviderClient {

  private static final Logger log = LoggerFactory.getLogger(AnthropicLlmProviderClient.class);

  private static final String SYSTEM_PROMPT =
      """
      You are a sales call analyst for an Indian real estate company (Sri Tirumala Housing).
      Analyze the following call transcript and return a JSON object with these fields:
      - summaryText: 3 to 5 short bullet points summarising the call, separated by
          newline characters. Each bullet must start with "• " (bullet + space)
          and be one short sentence (under 120 chars). No paragraphs.
          Example value:
          "• Customer enquired about ARKP Phase 2 — open plots\\n• Budget ₹15-20L, ready to invest in 30 days\\n• Asked about 0% EMI structure, satisfied with answer\\n• Site visit booked for Sat 11am"
      - customerIntent: One of: buying, exploring, comparing, investment, renting, refinancing, not_interested, unclear
      - keyQuestions: Array of key questions the customer asked
      - keyObjections: Array of objections or concerns the customer raised
      - agreedNextSteps: Array of next steps agreed upon during the call
      - suggestedDisposition: Suggested disposition for this lead (e.g., "interested", "follow_up", "not_interested", "site_visit_scheduled")
      - suggestedNextAction: Suggested next action for the sales executive
      - qualityScore: Integer 1-100 rating of the sales executive's performance
      - qualityBreakdown: Object with scores for: greeting (1-10), needDiscovery (1-10), productPresentation (1-10), objectionHandling (1-10), closing (1-10)

      Return ONLY valid JSON, no markdown, no explanation.""";

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String model;

  public AnthropicLlmProviderClient(
      @Value("${app.ai.llm.anthropic.api-key}") String apiKey,
      @Value("${app.ai.llm.anthropic.model}") String model,
      ObjectMapper objectMapper) {
    this.model = model;
    this.objectMapper = objectMapper;
    this.restClient =
        RestClient.builder()
            .baseUrl("https://api.anthropic.com")
            .defaultHeader("x-api-key", apiKey)
            .defaultHeader("anthropic-version", "2023-06-01")
            .build();

    log.info("Anthropic LLM provider initialized (model={})", model);
  }

  @Override
  public LlmAnalysisResult analyzeTranscript(String transcriptText, String languageDetected) {
    try {
      String userMessage =
          "Transcript language: "
              + languageDetected
              + "\n\nTranscript:\n"
              + transcriptText;

      Map<String, Object> requestBody =
          Map.of(
              "model", model,
              "max_tokens", 2048,
              "system", SYSTEM_PROMPT,
              "messages", List.of(Map.of("role", "user", "content", userMessage)));

      String responseBody =
          restClient
              .post()
              .uri("/v1/messages")
              .contentType(MediaType.APPLICATION_JSON)
              .body(requestBody)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);

      // Extract text from content[0].text
      JsonNode content = root.path("content");
      if (!content.isArray() || content.isEmpty()) {
        throw new AiException("Anthropic returned empty content", HttpStatus.BAD_GATEWAY);
      }
      String text = content.get(0).path("text").asText("");

      // Parse the JSON response
      JsonNode analysis = objectMapper.readTree(text);

      String summaryText = analysis.path("summaryText").asText("");
      String intentStr = analysis.path("customerIntent").asText("unclear");
      CustomerIntent customerIntent;
      try {
        customerIntent = CustomerIntent.valueOf(intentStr);
      } catch (IllegalArgumentException e) {
        customerIntent = CustomerIntent.unclear;
      }

      List<String> keyQuestions = jsonArrayToList(analysis.path("keyQuestions"));
      List<String> keyObjections = jsonArrayToList(analysis.path("keyObjections"));
      List<String> agreedNextSteps = jsonArrayToList(analysis.path("agreedNextSteps"));
      String suggestedDisposition = analysis.path("suggestedDisposition").asText("");
      String suggestedNextAction = analysis.path("suggestedNextAction").asText("");
      int qualityScore = analysis.path("qualityScore").asInt(0);
      String qualityBreakdownJson =
          analysis.has("qualityBreakdown")
              ? objectMapper.writeValueAsString(analysis.path("qualityBreakdown"))
              : "{}";

      // Calculate cost from usage
      JsonNode usage = root.path("usage");
      int inputTokens = usage.path("input_tokens").asInt(0);
      int outputTokens = usage.path("output_tokens").asInt(0);
      // Sonnet pricing: $3/MTok input, $15/MTok output → in paise (₹84/USD approx)
      double inputCostUsd = inputTokens * 3.0 / 1_000_000;
      double outputCostUsd = outputTokens * 15.0 / 1_000_000;
      int costPaise = (int) Math.ceil((inputCostUsd + outputCostUsd) * 84 * 100);

      String usedModel = root.path("model").asText(model);

      log.info(
          "Anthropic analysis complete: intent={}, quality={}, tokens={}+{}, cost={}p",
          customerIntent,
          qualityScore,
          inputTokens,
          outputTokens,
          costPaise);

      return new LlmAnalysisResult(
          summaryText,
          customerIntent,
          keyQuestions,
          keyObjections,
          agreedNextSteps,
          suggestedDisposition,
          suggestedNextAction,
          qualityScore,
          qualityBreakdownJson,
          usedModel,
          costPaise);

    } catch (AiException e) {
      throw e;
    } catch (Exception e) {
      log.error("Anthropic analysis failed: {}", e.getMessage());
      throw new AiException(
          "Failed to analyze transcript via Anthropic: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  private List<String> jsonArrayToList(JsonNode node) {
    List<String> result = new ArrayList<>();
    if (node != null && node.isArray()) {
      for (JsonNode item : node) {
        result.add(item.asText());
      }
    }
    return result;
  }

  @Override
  public LlmProvider getProvider() {
    return LlmProvider.anthropic;
  }
}
