package in.thebotcompany.sthcrm.ai.transcription.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.ai.transcription.dto.SttResult;
import in.thebotcompany.sthcrm.ai.transcription.entity.SttProvider;
import java.math.BigDecimal;
import java.math.RoundingMode;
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
@ConditionalOnProperty(name = "app.ai.stt.provider", havingValue = "deepgram")
public class DeepgramSttProviderClient implements SttProviderClient {

  private static final Logger log = LoggerFactory.getLogger(DeepgramSttProviderClient.class);

  private final RestClient restClient;
  private final ObjectMapper objectMapper;

  public DeepgramSttProviderClient(
      @Value("${app.ai.stt.deepgram.api-key}") String apiKey, ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.restClient =
        RestClient.builder()
            .baseUrl("https://api.deepgram.com/v1")
            .defaultHeader("Authorization", "Token " + apiKey)
            .build();

    log.info("Deepgram STT provider initialized");
  }

  @Override
  public SttResult transcribe(String recordingUrl, Integer durationSeconds) {
    try {
      String responseBody =
          restClient
              .post()
              .uri(
                  "/listen?model=nova-2&language=hi&diarize=true&punctuate=true&smart_format=true")
              .contentType(MediaType.APPLICATION_JSON)
              .body(Map.of("url", recordingUrl))
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      JsonNode results = root.path("results");
      JsonNode channels = results.path("channels");

      if (!channels.isArray() || channels.isEmpty()) {
        throw new AiException("Deepgram returned empty results", HttpStatus.BAD_GATEWAY);
      }

      JsonNode firstChannel = channels.get(0);
      JsonNode alternatives = firstChannel.path("alternatives");
      if (!alternatives.isArray() || alternatives.isEmpty()) {
        throw new AiException("Deepgram returned no alternatives", HttpStatus.BAD_GATEWAY);
      }

      JsonNode best = alternatives.get(0);
      String transcript = best.path("transcript").asText("");
      double confidence = best.path("confidence").asDouble(0.0);
      String detectedLanguage =
          firstChannel.path("detected_language").asText(
              results.path("channels").get(0).path("detected_language").asText("hi"));

      // Extract speaker segments from words
      List<Map<String, Object>> segments = new ArrayList<>();
      JsonNode words = best.path("words");
      if (words.isArray()) {
        int currentSpeaker = -1;
        double segmentStart = 0;
        StringBuilder segmentText = new StringBuilder();

        for (JsonNode word : words) {
          int speaker = word.path("speaker").asInt(-1);
          if (speaker != currentSpeaker && currentSpeaker != -1) {
            segments.add(
                Map.of(
                    "speaker", currentSpeaker,
                    "start", segmentStart,
                    "end", word.path("start").asDouble(),
                    "text", segmentText.toString().trim()));
            segmentText = new StringBuilder();
            segmentStart = word.path("start").asDouble();
          }
          if (currentSpeaker == -1) {
            segmentStart = word.path("start").asDouble();
          }
          currentSpeaker = speaker;
          segmentText.append(word.path("punctuated_word").asText(word.path("word").asText("")));
          segmentText.append(" ");
        }
        if (!segmentText.isEmpty() && currentSpeaker != -1) {
          segments.add(
              Map.of(
                  "speaker", currentSpeaker,
                  "start", segmentStart,
                  "end", words.get(words.size() - 1).path("end").asDouble(),
                  "text", segmentText.toString().trim()));
        }
      }

      String speakerSegmentsJson = objectMapper.writeValueAsString(segments);

      // Duration from metadata or param
      JsonNode metadata = root.path("metadata");
      int duration =
          durationSeconds != null
              ? durationSeconds
              : (int) Math.ceil(metadata.path("duration").asDouble(0));

      // Estimate cost: Deepgram Nova-2 ~$0.0043/min (~₹0.36/min = 36 paise/min)
      int costPaise = (int) Math.ceil(duration / 60.0 * 36);

      log.info(
          "Deepgram transcription complete: {}s, confidence={}, language={}",
          duration,
          confidence,
          detectedLanguage);

      return new SttResult(
          transcript,
          detectedLanguage,
          BigDecimal.valueOf(confidence).setScale(4, RoundingMode.HALF_UP),
          speakerSegmentsJson,
          duration,
          costPaise);

    } catch (AiException e) {
      throw e;
    } catch (Exception e) {
      log.error("Deepgram transcription failed for {}: {}", recordingUrl, e.getMessage());
      throw new AiException(
          "Failed to transcribe via Deepgram: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public SttProvider getProvider() {
    return SttProvider.deepgram;
  }
}
