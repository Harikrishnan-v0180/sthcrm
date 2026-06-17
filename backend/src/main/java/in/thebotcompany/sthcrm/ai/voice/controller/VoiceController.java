package in.thebotcompany.sthcrm.ai.voice.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/ai/voice")
@Tag(name = "AI Voice", description = "Speech-to-text for the Mentor chat input")
public class VoiceController {

  private static final Logger log = LoggerFactory.getLogger(VoiceController.class);

  private final RestClient whisperClient;
  private final ObjectMapper objectMapper;
  private final boolean configured;

  public VoiceController(
      @Value("${app.ai.stt.whisper.api-key:}") String apiKey,
      @Value("${app.ai.stt.whisper.base-url:https://api.openai.com}") String baseUrl,
      ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.configured = apiKey != null && !apiKey.isBlank();
    this.whisperClient =
        RestClient.builder()
            .baseUrl(baseUrl)
            .defaultHeader("Authorization", "Bearer " + (apiKey == null ? "" : apiKey))
            .build();
  }

  @PostMapping(value = "/transcribe", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Transcribe an audio blob via Whisper, return the text")
  public ResponseEntity<Map<String, String>> transcribe(
      @RequestParam("audio") MultipartFile audio) {
    if (!configured) {
      return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
          .body(Map.of("error", "Voice transcription is not configured"));
    }
    if (audio == null || audio.isEmpty()) {
      return ResponseEntity.badRequest().body(Map.of("error", "Empty audio upload"));
    }
    try {
      byte[] bytes = audio.getBytes();
      String origFilename = audio.getOriginalFilename();
      final String filename =
          origFilename == null || origFilename.isBlank() ? "audio.webm" : origFilename;
      ByteArrayResource fileResource =
          new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
              return filename;
            }
          };

      MultiValueMap<String, Object> formData = new LinkedMultiValueMap<>();
      formData.add("file", fileResource);
      formData.add("model", "whisper-1");
      formData.add("response_format", "json");

      String responseBody =
          whisperClient
              .post()
              .uri("/v1/audio/transcriptions")
              .contentType(MediaType.MULTIPART_FORM_DATA)
              .body(formData)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody == null ? "{}" : responseBody);
      String text = root.path("text").asText("");
      return ResponseEntity.ok(Map.of("text", text));
    } catch (IOException | RestClientException e) {
      log.error("Voice transcription failed: {}", e.getMessage());
      return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
          .body(Map.of("error", "Transcription failed"));
    }
  }
}
