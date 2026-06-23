package in.thebotcompany.sthcrm.ai.roleplay.tts;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * OpenAI TTS provider for role-play customer speech synthesis.
 *
 * <p>Supports both buffered ({@link #synthesise}) and streaming ({@link #synthesiseStream})
 * modes. The API key and voice config are never exposed to the browser.
 */
@Service
public class OpenAiRolePlayTtsProvider {

  private static final Logger log = LoggerFactory.getLogger(OpenAiRolePlayTtsProvider.class);

  private static final String OPENAI_TTS_URL = "https://api.openai.com/v1/audio/speech";

  @Value("${app.ai.openai.api-key:}")
  private String openAiApiKey;

  @Value("${app.ai.openai.tts.model:gpt-4o-mini-tts}")
  private String ttsModel;

  @Value("${app.ai.openai.tts.format:mp3}")
  private String ttsFormat;

  @Value("${app.ai.roleplay.voices.male:cedar}")
  private String maleVoice;

  @Value("${app.ai.roleplay.voices.female:marin}")
  private String femaleVoice;

  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;

  public OpenAiRolePlayTtsProvider(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(15))
        .build();
  }

  /** Returns true when an API key is present and non-blank. */
  public boolean isConfigured() {
    return openAiApiKey != null && !openAiApiKey.isBlank();
  }

  /** Resolves the voice name from the avatar gender. */
  String resolveVoice(AvatarGender gender) {
    return gender == AvatarGender.MALE ? maleVoice : femaleVoice;
  }

  /** Returns speaking instructions tuned for the given BCP-47 language code. */
  String getSpeakingInstructions(String languageCode) {
    return switch (languageCode) {
      case "te-IN" ->
          "Speak naturally in Telugu as a property customer. "
          + "Pronounce real-estate terms clearly. "
          + "Use a conversational tone and moderate pace.";
      case "hi-IN" ->
          "Speak naturally in Hindi as a property customer. "
          + "Use clear pronunciation, a conversational tone and moderate pace.";
      default ->
          "Speak naturally as an Indian property customer. "
          + "Use a clear, conversational tone and moderate pace.";
    };
  }

  /**
   * Synthesises {@code text} and returns the complete audio as a {@link GeneratedAudio}.
   *
   * @param text          the customer turn text (comes from the persisted AI turn, not the browser)
   * @param languageCode  BCP-47 code from the persisted session
   * @param gender        avatar gender from the persisted session
   * @param sessionId     used only for diagnostic logging
   * @param turnId        used only for diagnostic logging
   * @return audio bytes with the correct MIME type
   * @throws AiException on quota, auth, or provider error
   */
  public GeneratedAudio synthesise(
      String text,
      String languageCode,
      AvatarGender gender,
      UUID sessionId,
      UUID turnId) {

    String voice = resolveVoice(gender);
    String instructions = getSpeakingInstructions(languageCode);

    log.info("[OPENAI-TTS] sessionId={} turnId={} lang={} gender={} voice={} model={}",
        sessionId, turnId, languageCode, gender, voice, ttsModel);

    String bodyJson = buildRequestJson(text, voice, instructions);

    HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create(OPENAI_TTS_URL))
        .header("Authorization", "Bearer " + openAiApiKey)
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(bodyJson))
        .timeout(Duration.ofSeconds(90))
        .build();

    try {
      HttpResponse<byte[]> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());

      int status = response.statusCode();
      log.info("[OPENAI-TTS] providerStatus={} sessionId={} turnId={}", status, sessionId, turnId);

      if (status == 200) {
        String mimeType = "mp3".equals(ttsFormat) ? "audio/mpeg" : "audio/wav";
        return new GeneratedAudio(response.body(), mimeType);
      }

      if (status == 429) {
        throw new AiException("OpenAI TTS quota exceeded", HttpStatus.TOO_MANY_REQUESTS);
      }

      throw new AiException("TTS provider error: " + status, HttpStatus.BAD_GATEWAY);

    } catch (AiException ex) {
      throw ex;
    } catch (Exception ex) {
      log.error("[OPENAI-TTS] call failed for session={}: {}", sessionId, ex.getMessage());
      throw new AiException("TTS provider error: " + ex.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  /**
   * Synthesises {@code text} and returns an {@link InputStream} for streaming to the client.
   *
   * <p>The caller is responsible for closing the returned stream.
   *
   * @param text         the customer turn text
   * @param languageCode BCP-47 language code
   * @param gender       avatar gender
   * @return raw audio stream (caller must close)
   * @throws AiException on quota, auth, or provider error
   */
  public InputStream synthesiseStream(String text, String languageCode, AvatarGender gender) {

    String voice = resolveVoice(gender);
    String instructions = getSpeakingInstructions(languageCode);

    log.info("[OPENAI-TTS] stream lang={} gender={} voice={} model={}",
        languageCode, gender, voice, ttsModel);

    String bodyJson = buildRequestJson(text, voice, instructions);

    HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create(OPENAI_TTS_URL))
        .header("Authorization", "Bearer " + openAiApiKey)
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(bodyJson))
        .timeout(Duration.ofSeconds(90))
        .build();

    try {
      HttpResponse<InputStream> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());

      int status = response.statusCode();
      log.info("[OPENAI-TTS] stream providerStatus={}", status);

      if (status == 200) {
        return response.body();
      }

      // Drain and close the stream before throwing
      try {
        response.body().close();
      } catch (Exception ignored) {
        // best-effort close
      }

      if (status == 429) {
        throw new AiException("OpenAI TTS quota exceeded", HttpStatus.TOO_MANY_REQUESTS);
      }

      throw new AiException("TTS provider error: " + status, HttpStatus.BAD_GATEWAY);

    } catch (AiException ex) {
      throw ex;
    } catch (Exception ex) {
      log.error("[OPENAI-TTS] stream call failed: {}", ex.getMessage());
      throw new AiException("TTS provider error: " + ex.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private String buildRequestJson(String text, String voice, String instructions) {
    // Use LinkedHashMap to produce deterministic JSON key order
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", ttsModel);
    body.put("input", text);
    body.put("voice", voice);
    body.put("instructions", instructions);
    body.put("response_format", ttsFormat);
    try {
      return objectMapper.writeValueAsString(body);
    } catch (Exception ex) {
      throw new AiException("Failed to build TTS request", HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
