package in.thebotcompany.sthcrm.ai.roleplay.tts;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Calls Gemini's generateContent endpoint with AUDIO response modality to synthesise
 * role-play customer speech for all enabled languages (en-IN, te-IN, hi-IN),
 * then converts the raw PCM payload into a valid WAV file.
 *
 * <p>Security invariants:
 * <ul>
 *   <li>The API key is sent only as the {@code x-goog-api-key} request header —
 *       never logged, never returned to the browser.</li>
 *   <li>The text to synthesise comes from the persisted AI turn, not from the
 *       frontend request body.</li>
 *   <li>Voice selection is derived only from the persisted session language and
 *       avatar gender — the frontend cannot override it.</li>
 * </ul>
 */
@Component
public class GeminiRolePlayTtsProvider {

  private static final Logger log = LoggerFactory.getLogger(GeminiRolePlayTtsProvider.class);

  private static final String GEMINI_TTS_BASE =
      "https://generativelanguage.googleapis.com/v1beta/models/";

  private static final Map<String, String> SPEAKING_INSTRUCTIONS = Map.of(
      "en-IN",
          "Speak naturally in clear Indian English with a professional, conversational "
          + "real-estate customer tone. "
          + "Read only the supplied customer response. "
          + "Do not add, remove, translate or rewrite any words.\n\n",
      "te-IN",
          "Speak naturally in conversational Telugu with clear pronunciation and a moderate pace. "
          + "Read only the supplied Telugu customer response. "
          + "Do not translate, add, remove or rewrite any words.\n\n",
      "hi-IN",
          "Speak naturally in conversational Hindi with clear pronunciation and a moderate pace. "
          + "Read only the supplied Hindi customer response. "
          + "Do not translate, add, remove or rewrite any words.\n\n");

  private final GeminiTtsProperties properties;
  private final PcmToWavConverter wavConverter;
  private final ObjectMapper objectMapper;
  private final RolePlayVoiceResolver voiceResolver;
  private final HttpClient httpClient;

  public GeminiRolePlayTtsProvider(
      GeminiTtsProperties properties,
      PcmToWavConverter wavConverter,
      ObjectMapper objectMapper,
      RolePlayVoiceResolver voiceResolver) {
    this.properties = properties;
    this.wavConverter = wavConverter;
    this.objectMapper = objectMapper;
    this.voiceResolver = voiceResolver;
    this.httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(15))
        .build();
  }

  /** Returns true when all required configuration is present. */
  public boolean isConfigured() {
    return properties.isConfigured();
  }

  /**
   * Synthesises {@code text} using the voice configured for {@code languageCode} and
   * {@code avatarGender}.
   *
   * @param text          the customer response text (from the persisted AI turn)
   * @param languageCode  BCP-47 code from the persisted session
   * @param avatarGender  MALE or FEMALE from the persisted session
   * @param sessionId     used only for diagnostic logging
   * @param turnId        used only for diagnostic logging
   * @return a valid WAV file ready to stream to the browser
   * @throws AiException on any provider or configuration error with a safe message
   */
  public GeneratedAudio synthesise(String text, String languageCode, AvatarGender avatarGender,
      UUID sessionId, UUID turnId) {

    if (!isConfigured()) {
      throw new AiException(
          "Gemini TTS configuration is incomplete. "
          + "Set GEMINI_API_KEY and configure all voice mappings.",
          HttpStatus.SERVICE_UNAVAILABLE);
    }

    String voiceName = voiceResolver.resolve(languageCode, avatarGender);
    long startMs = System.currentTimeMillis();

    log.info("[GEMINI-TTS] sessionId={} turnId={}", sessionId, turnId);
    log.info("[GEMINI-TTS] lang={} avatarGender={}", languageCode, avatarGender);
    log.info("[GEMINI-TTS] model={} voice={}", properties.model(), voiceName);

    String instruction = SPEAKING_INSTRUCTIONS.getOrDefault(
        languageCode, "Read the following customer response:\n\n");
    String prompt = instruction + text;

    Map<String, Object> requestBody = Map.of(
        "contents", List.of(Map.of(
            "parts", List.of(Map.of("text", prompt)))),
        "generationConfig", Map.of(
            "responseModalities", List.of("AUDIO"),
            "speechConfig", Map.of(
                "voiceConfig", Map.of(
                    "prebuiltVoiceConfig", Map.of("voiceName", voiceName)))));

    String url = GEMINI_TTS_BASE + properties.model() + ":generateContent";

    try {
      String bodyJson = objectMapper.writeValueAsString(requestBody);

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(url))
          .header("Content-Type", "application/json")
          .header("x-goog-api-key", properties.apiKey())
          .POST(HttpRequest.BodyPublishers.ofString(bodyJson))
          .timeout(Duration.ofSeconds(60))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      log.info("[GEMINI-TTS] providerStatus={}", response.statusCode());

      if (response.statusCode() == 429) {
        throw new AiException(
            "Gemini API quota has been reached. Please retry later.",
            HttpStatus.TOO_MANY_REQUESTS);
      }
      if (response.statusCode() == 401 || response.statusCode() == 403) {
        throw new AiException(
            "Gemini speech generation is temporarily unavailable.",
            HttpStatus.BAD_GATEWAY);
      }
      if (response.statusCode() == 404) {
        throw new AiException(
            "The configured Gemini TTS model is unavailable: " + properties.model(),
            HttpStatus.BAD_GATEWAY);
      }
      if (response.statusCode() != 200) {
        log.error("[GEMINI-TTS] unexpected status={} (body truncated to 200 chars): {}",
            response.statusCode(),
            response.body().substring(0, Math.min(200, response.body().length())));
        throw new AiException(
            "Gemini speech generation is temporarily unavailable.",
            HttpStatus.BAD_GATEWAY);
      }

      byte[] pcmBytes = extractPcm(response.body());
      log.info("[GEMINI-TTS] pcmBytes={}", pcmBytes.length);

      byte[] wavBytes = wavConverter.convert(
          pcmBytes,
          properties.sampleRate(),
          properties.channels(),
          properties.sampleSizeBits());

      validateWav(wavBytes, pcmBytes.length);

      log.info("[GEMINI-TTS] wavBytes={}", wavBytes.length);
      log.info("[GEMINI-TTS] durationMs={}", System.currentTimeMillis() - startMs);

      return new GeneratedAudio(wavBytes, "audio/wav");

    } catch (AiException ex) {
      throw ex;
    } catch (Exception ex) {
      log.error("[GEMINI-TTS] call failed for session={}: {}", sessionId, ex.getMessage());
      throw new AiException(
          "Gemini speech generation is temporarily unavailable.",
          HttpStatus.BAD_GATEWAY);
    }
  }

  // ── Response parsing ──────────────────────────────────────────────────────────

  byte[] extractPcm(String responseBody) {
    JsonNode root;
    try {
      root = objectMapper.readTree(responseBody);
    } catch (Exception ex) {
      throw new AiException("Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }

    JsonNode candidates = root.path("candidates");
    if (!candidates.isArray() || candidates.isEmpty()) {
      throw new AiException("Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }

    JsonNode parts = candidates.get(0).path("content").path("parts");
    if (!parts.isArray() || parts.isEmpty()) {
      throw new AiException("Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }

    for (JsonNode part : parts) {
      JsonNode inlineData = part.path("inlineData");
      if (!inlineData.isMissingNode() && !inlineData.isNull()) {
        String data = inlineData.path("data").asText(null);
        if (data == null || data.isBlank()) {
          throw new AiException(
              "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
        }
        byte[] pcm;
        try {
          pcm = Base64.getDecoder().decode(data);
        } catch (IllegalArgumentException ex) {
          throw new AiException(
              "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
        }
        if (pcm.length == 0) {
          throw new AiException(
              "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
        }
        return pcm;
      }
    }

    throw new AiException("Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
  }

  private static void validateWav(byte[] wav, int expectedPcmLength) {
    if (wav.length <= 44) {
      throw new AiException(
          "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }
    if (wav[0] != 'R' || wav[1] != 'I' || wav[2] != 'F' || wav[3] != 'F') {
      throw new AiException(
          "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }
    if (wav[8] != 'W' || wav[9] != 'A' || wav[10] != 'V' || wav[11] != 'E') {
      throw new AiException(
          "Gemini returned an invalid audio response.", HttpStatus.BAD_GATEWAY);
    }
    int dataSizeInHeader =
        (wav[40] & 0xFF)
        | ((wav[41] & 0xFF) << 8)
        | ((wav[42] & 0xFF) << 16)
        | ((wav[43] & 0xFF) << 24);
    if (dataSizeInHeader != expectedPcmLength) {
      log.warn("[GEMINI-TTS] WAV size mismatch: header={} actual={} — audio may be truncated",
          dataSizeInHeader, expectedPcmLength);
    }
  }
}
