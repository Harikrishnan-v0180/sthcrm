package in.thebotcompany.p2crm.ai.roleplay.tts;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RolePlayTtsService {

  private static final Logger log = LoggerFactory.getLogger(RolePlayTtsService.class);
  private static final String GOOGLE_TTS_URL =
      "https://texttospeech.googleapis.com/v1/text:synthesize?key=";
  private static final String SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";

  public record TtsResult(byte[] audio, String mimeType) {}

  @Value("${app.ai.tts.fallback-provider:none}")
  private String fallbackProvider;

  @Value("${app.ai.tts.sarvam.api-key:}")
  private String sarvamApiKey;

  @Value("${app.ai.tts.google-cloud.api-key:}")
  private String googleCloudApiKey;

  @Value("${app.ai.tts.azure.api-key:}")
  private String azureApiKey;

  @Value("${app.ai.tts.azure.region:eastus}")
  private String azureRegion;

  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;
  private final SarvamVoicePaceResolver voicePaceResolver;

  public RolePlayTtsService(ObjectMapper objectMapper, SarvamVoicePaceResolver voicePaceResolver) {
    this.objectMapper     = objectMapper;
    this.voicePaceResolver = voicePaceResolver;
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
  }

  /**
   * Synthesize text to speech. Returns null when no provider is configured.
   */
  public TtsResult synthesize(String text, String languageCode, String gender) {
    return switch (fallbackProvider) {
      case "sarvam" -> {
        if (sarvamApiKey == null || sarvamApiKey.isBlank()) {
          log.warn("Sarvam TTS selected but SARVAM_API_KEY not set");
          yield null;
        }
        yield callSarvamTts(text, languageCode, gender);
      }
      case "azure" -> {
        if (azureApiKey == null || azureApiKey.isBlank()) {
          log.warn("Azure TTS selected but AZURE_TTS_API_KEY not set");
          yield null;
        }
        yield callAzureTts(text, languageCode, gender);
      }
      case "google-cloud" -> {
        if (googleCloudApiKey == null || googleCloudApiKey.isBlank()) {
          log.warn("Google Cloud TTS selected but GOOGLE_CLOUD_TTS_API_KEY not set");
          yield null;
        }
        yield callGoogleCloudTts(text, languageCode, gender);
      }
      default -> null;
    };
  }

  private TtsResult callSarvamTts(String text, String languageCode, String gender) {
    try {
      String speaker = selectSarvamSpeaker(languageCode, gender);
      double pace    = voicePaceResolver.resolve(speaker);
      Map<String, Object> requestBody = Map.of(
          "inputs", List.of(text),
          "target_language_code", languageCode,
          "speaker", speaker,
          "model", "bulbul:v3",
          "pace", pace,
          "enable_preprocessing", true);

      String body = objectMapper.writeValueAsString(requestBody);
      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(SARVAM_TTS_URL))
          .header("api-subscription-key", sarvamApiKey)
          .header("Content-Type", "application/json")
          .POST(HttpRequest.BodyPublishers.ofString(body))
          .timeout(Duration.ofSeconds(30))
          .build();

      HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) {
        log.error("Sarvam TTS HTTP {}: {}", response.statusCode(),
            response.body().substring(0, Math.min(200, response.body().length())));
        return null;
      }

      String audioBase64 = objectMapper.readTree(response.body())
          .path("audios").path(0).asText();
      if (audioBase64.isBlank()) {
        log.error("Sarvam TTS returned empty audio");
        return null;
      }
      return new TtsResult(Base64.getDecoder().decode(audioBase64), "audio/wav");
    } catch (Exception ex) {
      log.error("Sarvam TTS call failed: {}", ex.getMessage());
      return null;
    }
  }

  private TtsResult callAzureTts(String text, String languageCode, String gender) {
    try {
      String voiceName = selectAzureVoiceName(languageCode, gender);
      String ssml = String.format(
          "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='%s'>"
          + "<voice name='%s'>%s</voice></speak>",
          languageCode, voiceName, escapeXml(text));

      String url = String.format(
          "https://%s.tts.speech.microsoft.com/cognitiveservices/v1", azureRegion);

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(url))
          .header("Ocp-Apim-Subscription-Key", azureApiKey)
          .header("Content-Type", "application/ssml+xml")
          .header("X-Microsoft-OutputFormat", "audio-16khz-128kbitrate-mono-mp3")
          .POST(HttpRequest.BodyPublishers.ofString(ssml))
          .timeout(Duration.ofSeconds(30))
          .build();

      HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
      if (response.statusCode() != 200) {
        log.error("Azure TTS HTTP {}: {}", response.statusCode(),
            new String(response.body()).substring(0, Math.min(200, response.body().length)));
        return null;
      }
      return new TtsResult(response.body(), "audio/mpeg");
    } catch (Exception ex) {
      log.error("Azure TTS call failed: {}", ex.getMessage());
      return null;
    }
  }

  private TtsResult callGoogleCloudTts(String text, String languageCode, String gender) {
    try {
      String voiceName = selectGoogleVoiceName(languageCode, gender);
      String ssmlGender = "FEMALE".equalsIgnoreCase(gender) ? "FEMALE" : "MALE";

      Map<String, Object> requestBody = Map.of(
          "input", Map.of("text", text),
          "voice", Map.of(
              "languageCode", languageCode,
              "name", voiceName,
              "ssmlGender", ssmlGender),
          "audioConfig", Map.of(
              "audioEncoding", "MP3",
              "speakingRate", 0.95,
              "pitch", 0.0));

      String body = objectMapper.writeValueAsString(requestBody);
      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(GOOGLE_TTS_URL + googleCloudApiKey))
          .header("Content-Type", "application/json")
          .POST(HttpRequest.BodyPublishers.ofString(body))
          .timeout(Duration.ofSeconds(30))
          .build();

      HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) {
        log.error("Google Cloud TTS HTTP {}: {}", response.statusCode(),
            response.body().substring(0, Math.min(200, response.body().length())));
        return null;
      }

      String audioContent = objectMapper.readTree(response.body()).path("audioContent").asText();
      if (audioContent.isBlank()) {
        log.error("Google Cloud TTS returned empty audioContent");
        return null;
      }
      return new TtsResult(Base64.getDecoder().decode(audioContent), "audio/mpeg");
    } catch (Exception ex) {
      log.error("Google Cloud TTS call failed: {}", ex.getMessage());
      return null;
    }
  }

  private String selectSarvamSpeaker(String languageCode, String gender) {
    boolean female = "FEMALE".equalsIgnoreCase(gender);
    return switch (languageCode) {
      case "te-IN" -> female ? "priya"  : "shubh";
      case "hi-IN" -> female ? "priya"  : "shubh";
      case "ta-IN" -> female ? "ishita" : "ratan";
      case "kn-IN" -> female ? "ishita" : "shubh";
      default      -> female ? "simran" : "mani";   // en-IN
    };
  }

  private String selectAzureVoiceName(String languageCode, String gender) {
    boolean female = "FEMALE".equalsIgnoreCase(gender);
    return switch (languageCode) {
      case "te-IN" -> female ? "te-IN-ShrutiNeural"  : "te-IN-MohanNeural";
      case "hi-IN" -> female ? "hi-IN-SwaraNeural"   : "hi-IN-MadhurNeural";
      case "ta-IN" -> female ? "ta-IN-PallaviNeural" : "ta-IN-ValluvarNeural";
      default      -> female ? "en-IN-NeerjaNeural"  : "en-IN-PrabhatNeural";
    };
  }

  private String selectGoogleVoiceName(String languageCode, String gender) {
    boolean female = "FEMALE".equalsIgnoreCase(gender);
    return switch (languageCode) {
      case "ta-IN" -> female ? "ta-IN-Standard-A" : "ta-IN-Standard-B";
      case "te-IN" -> female ? "te-IN-Standard-A" : "te-IN-Standard-B";
      case "hi-IN" -> female ? "hi-IN-Wavenet-A"  : "hi-IN-Wavenet-B";
      default      -> female ? "en-IN-Wavenet-A"  : "en-IN-Wavenet-B";
    };
  }

  private static String escapeXml(String text) {
    return text.replace("&", "&amp;")
               .replace("<", "&lt;")
               .replace(">", "&gt;")
               .replace("\"", "&quot;")
               .replace("'", "&apos;");
  }

  public boolean isSarvamConfigured() {
    return "sarvam".equals(fallbackProvider)
        && sarvamApiKey != null
        && !sarvamApiKey.isBlank();
  }

  public List<String> supportedLanguages() {
    return List.of("en-IN", "hi-IN", "ta-IN", "te-IN");
  }
}
