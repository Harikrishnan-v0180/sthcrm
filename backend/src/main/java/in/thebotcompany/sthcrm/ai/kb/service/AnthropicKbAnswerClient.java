package in.thebotcompany.sthcrm.ai.kb.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult;
import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult.SourceCitation;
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
public class AnthropicKbAnswerClient implements KbAnswerClient {

  private static final Logger log = LoggerFactory.getLogger(AnthropicKbAnswerClient.class);

  private static final String SYSTEM_PROMPT =
      """
      You are a knowledgeable assistant for Sri Tirumala Housing, an Indian real estate company.
      Answer the customer's question using ONLY the provided context documents.
      If the answer is not found in the context, say so honestly.

      Return a JSON object with:
      - answer: A clear, helpful answer in natural language
      - citations: Array of objects with { documentName, pageNumber, snippetText } referencing the source chunks used

      Return ONLY valid JSON, no markdown, no explanation.""";

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String model;

  public AnthropicKbAnswerClient(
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

    log.info("Anthropic KB answer client initialized (model={})", model);
  }

  @Override
  public KbAnswerResult generateAnswer(String query, List<ContextChunk> contextChunks) {
    try {
      StringBuilder contextBuilder = new StringBuilder();
      contextBuilder.append("Context documents:\n\n");
      for (int i = 0; i < contextChunks.size(); i++) {
        ContextChunk chunk = contextChunks.get(i);
        contextBuilder.append("--- Document ").append(i + 1).append(" ---\n");
        contextBuilder.append("File: ").append(chunk.fileName());
        if (chunk.pageNumber() != null) {
          contextBuilder.append(" (Page ").append(chunk.pageNumber()).append(")");
        }
        contextBuilder.append("\n").append(chunk.chunkText()).append("\n\n");
      }

      String userMessage = contextBuilder + "\nCustomer question: " + query;

      Map<String, Object> requestBody =
          Map.of(
              "model", model,
              "max_tokens", 1024,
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
      JsonNode content = root.path("content");
      if (!content.isArray() || content.isEmpty()) {
        throw new AiException("Anthropic returned empty content", HttpStatus.BAD_GATEWAY);
      }

      String text = content.get(0).path("text").asText("");
      // Claude sometimes wraps JSON in ```json ... ``` despite "JSON only"
      // prompts. Strip code fences before parsing.
      String trimmed = text.trim();
      if (trimmed.startsWith("```")) {
        int firstNewline = trimmed.indexOf('\n');
        int lastFence = trimmed.lastIndexOf("```");
        if (firstNewline > 0 && lastFence > firstNewline) {
          trimmed = trimmed.substring(firstNewline + 1, lastFence).trim();
        }
      }
      JsonNode result = objectMapper.readTree(trimmed);

      String answer = result.path("answer").asText("");

      List<SourceCitation> citations = new ArrayList<>();
      JsonNode citationsNode = result.path("citations");
      if (citationsNode.isArray()) {
        for (JsonNode c : citationsNode) {
          citations.add(
              new SourceCitation(
                  c.path("documentName").asText(""),
                  c.has("pageNumber") && !c.path("pageNumber").isNull()
                      ? c.path("pageNumber").asInt()
                      : null,
                  c.path("snippetText").asText("")));
        }
      }

      log.info(
          "Anthropic KB answer generated for query '{}' with {} citations",
          query.length() > 50 ? query.substring(0, 50) + "..." : query,
          citations.size());

      return new KbAnswerResult(answer, citations);

    } catch (AiException e) {
      throw e;
    } catch (Exception e) {
      log.error("Anthropic KB answer generation failed: {}", e.getMessage());
      throw new AiException(
          "Failed to generate KB answer via Anthropic: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }
}
