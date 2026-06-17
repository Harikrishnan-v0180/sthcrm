package in.thebotcompany.sthcrm.ai.kb.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.service.AiException;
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
@ConditionalOnProperty(name = "app.ai.embedding.provider", havingValue = "openai")
public class OpenAiEmbeddingProviderClient implements EmbeddingProviderClient {

  private static final Logger log = LoggerFactory.getLogger(OpenAiEmbeddingProviderClient.class);

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String model;

  public OpenAiEmbeddingProviderClient(
      @Value("${app.ai.embedding.openai.api-key}") String apiKey,
      @Value("${app.ai.embedding.openai.model}") String model,
      ObjectMapper objectMapper) {
    this.model = model;
    this.objectMapper = objectMapper;
    this.restClient =
        RestClient.builder()
            .baseUrl("https://api.openai.com")
            .defaultHeader("Authorization", "Bearer " + apiKey)
            .build();

    log.info("OpenAI Embedding provider initialized (model={})", model);
  }

  @Override
  public float[] embed(String text) {
    try {
      Map<String, Object> requestBody = Map.of("model", model, "input", text);

      String responseBody =
          restClient
              .post()
              .uri("/v1/embeddings")
              .contentType(MediaType.APPLICATION_JSON)
              .body(requestBody)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      JsonNode data = root.path("data");
      if (!data.isArray() || data.isEmpty()) {
        throw new AiException("OpenAI returned empty embedding data", HttpStatus.BAD_GATEWAY);
      }

      JsonNode embedding = data.get(0).path("embedding");
      if (!embedding.isArray()) {
        throw new AiException("OpenAI returned invalid embedding format", HttpStatus.BAD_GATEWAY);
      }

      float[] result = new float[embedding.size()];
      for (int i = 0; i < embedding.size(); i++) {
        result[i] = (float) embedding.get(i).asDouble();
      }

      log.debug("OpenAI embedding generated: {} dimensions", result.length);
      return result;

    } catch (AiException e) {
      throw e;
    } catch (Exception e) {
      log.error("OpenAI embedding failed: {}", e.getMessage());
      throw new AiException(
          "Failed to generate embedding via OpenAI: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public String getProvider() {
    return "openai";
  }
}
