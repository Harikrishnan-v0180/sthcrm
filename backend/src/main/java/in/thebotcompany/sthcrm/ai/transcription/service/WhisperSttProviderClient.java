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
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "app.ai.stt.provider", havingValue = "whisper")
public class WhisperSttProviderClient implements SttProviderClient {

  private static final Logger log = LoggerFactory.getLogger(WhisperSttProviderClient.class);

  private final RestClient whisperClient;
  private final RestClient downloadClient;
  private final ObjectMapper objectMapper;

  public WhisperSttProviderClient(
      @Value("${app.ai.stt.whisper.api-key}") String apiKey,
      @Value("${app.ai.stt.whisper.base-url}") String baseUrl,
      ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.whisperClient =
        RestClient.builder()
            .baseUrl(baseUrl)
            .defaultHeader("Authorization", "Bearer " + apiKey)
            .build();
    this.downloadClient = RestClient.builder().build();

    log.info("Whisper STT provider initialized (baseUrl={})", baseUrl);
  }

  @Override
  public SttResult transcribe(String recordingUrl, Integer durationSeconds) {
    try {
      // Step 1: Download audio file (Whisper requires file upload, not URL)
      byte[] audioBytes =
          downloadClient.get().uri(recordingUrl).retrieve().body(byte[].class);

      if (audioBytes == null || audioBytes.length == 0) {
        throw new AiException(
            "Failed to download recording from " + recordingUrl, HttpStatus.BAD_GATEWAY);
      }

      // Step 2: Multipart upload to Whisper
      ByteArrayResource fileResource =
          new ByteArrayResource(audioBytes) {
            @Override
            public String getFilename() {
              return "audio.mp3";
            }
          };

      MultiValueMap<String, Object> formData = new LinkedMultiValueMap<>();
      formData.add("file", fileResource);
      formData.add("model", "whisper-1");
      formData.add("response_format", "verbose_json");

      String responseBody =
          whisperClient
              .post()
              .uri("/v1/audio/transcriptions")
              .contentType(MediaType.MULTIPART_FORM_DATA)
              .body(formData)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      String transcript = root.path("text").asText("");
      String language = root.path("language").asText("hi");
      double duration = root.path("duration").asDouble(durationSeconds != null ? durationSeconds : 0);

      // Build segments (Whisper has no speaker diarization)
      List<Map<String, Object>> segments = new ArrayList<>();
      JsonNode segmentsNode = root.path("segments");
      if (segmentsNode.isArray()) {
        for (JsonNode seg : segmentsNode) {
          segments.add(
              Map.of(
                  "start", seg.path("start").asDouble(),
                  "end", seg.path("end").asDouble(),
                  "text", seg.path("text").asText("")));
        }
      }
      String speakerSegmentsJson = objectMapper.writeValueAsString(segments);

      int durationSec = (int) Math.ceil(duration);

      // Estimate cost: Whisper ~$0.006/min (~₹0.50/min = 50 paise/min)
      int costPaise = (int) Math.ceil(durationSec / 60.0 * 50);

      log.info(
          "Whisper transcription complete: {}s, language={}", durationSec, language);

      return new SttResult(
          transcript,
          language,
          BigDecimal.valueOf(0.85).setScale(4, RoundingMode.HALF_UP),
          speakerSegmentsJson,
          durationSec,
          costPaise);

    } catch (AiException e) {
      throw e;
    } catch (Exception e) {
      log.error("Whisper transcription failed for {}: {}", recordingUrl, e.getMessage());
      throw new AiException(
          "Failed to transcribe via Whisper: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public SttProvider getProvider() {
    return SttProvider.whisper;
  }
}
