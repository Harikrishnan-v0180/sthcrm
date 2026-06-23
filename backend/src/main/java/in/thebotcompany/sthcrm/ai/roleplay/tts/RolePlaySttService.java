package in.thebotcompany.sthcrm.ai.roleplay.tts;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RolePlaySttService {

  private static final Logger log = LoggerFactory.getLogger(RolePlaySttService.class);
  private static final String SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text";

  @Value("${app.ai.tts.sarvam.api-key:}")
  private String sarvamApiKey;

  @Value("${app.ai.tts.fallback-provider:none}")
  private String provider;

  @Value("${app.ai.stt.provider:mock}")
  private String sttProvider;

  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;

  public RolePlaySttService(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
  }

  public boolean isAvailable() {
    // "openai" provider is handled externally by OpenAiRolePlaySttService — still report available
    if ("openai".equals(sttProvider)) {
      return true;
    }
    return "sarvam".equals(provider) && sarvamApiKey != null && !sarvamApiKey.isBlank();
  }

  /**
   * Transcribe audio bytes to text using Sarvam AI ASR.
   *
   * @param audioBytes raw audio (WebM/WAV/MP4 — browser MediaRecorder output)
   * @param filename   filename hint including extension (e.g. "recording.webm")
   * @param languageCode BCP-47 code, e.g. "te-IN"
   * @return transcript string, or null on failure
   */
  public String transcribe(byte[] audioBytes, String filename, String languageCode) {
    if (!isAvailable()) {
      log.warn("[ROLEPLAY-STT] Sarvam not configured — AI_TTS_FALLBACK_PROVIDER={}", provider);
      return null;
    }
    try {
      return callSarvamAsr(audioBytes, filename != null ? filename : "audio.webm", languageCode);
    } catch (Exception ex) {
      log.error("[ROLEPLAY-STT] Unexpected error: {}", ex.getMessage(), ex);
      return null;
    }
  }

  private String callSarvamAsr(byte[] audioBytes, String filename, String languageCode) throws Exception {
    String boundary = "----RolePlayBoundary" + UUID.randomUUID().toString().replace("-", "");

    String contentType = guessContentType(filename);
    byte[] body = buildMultipart(boundary, audioBytes, filename, contentType, languageCode);

    HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create(SARVAM_STT_URL))
        .header("api-subscription-key", sarvamApiKey)
        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
        .POST(HttpRequest.BodyPublishers.ofByteArray(body))
        .timeout(Duration.ofSeconds(30))
        .build();

    HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() != 200) {
      log.error("[ROLEPLAY-STT] Sarvam ASR HTTP {}: {}", response.statusCode(),
          response.body().substring(0, Math.min(300, response.body().length())));
      return null;
    }

    String transcript = objectMapper.readTree(response.body()).path("transcript").asText();
    if (transcript.isBlank()) {
      log.warn("[ROLEPLAY-STT] Sarvam returned empty transcript for lang={}", languageCode);
      return null;
    }
    log.info("[ROLEPLAY-STT] lang={} chars={} transcript={}", languageCode,
        transcript.length(), transcript.substring(0, Math.min(80, transcript.length())));
    return transcript;
  }

  private byte[] buildMultipart(
      String boundary, byte[] audio, String filename, String contentType, String languageCode)
      throws Exception {

    ByteArrayOutputStream out = new ByteArrayOutputStream();
    String CRLF = "\r\n";

    // -- file part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"" + CRLF)
        .getBytes(StandardCharsets.UTF_8));
    out.write(("Content-Type: " + contentType + CRLF + CRLF)
        .getBytes(StandardCharsets.UTF_8));
    out.write(audio);
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- language_code part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(("Content-Disposition: form-data; name=\"language_code\"" + CRLF + CRLF)
        .getBytes(StandardCharsets.UTF_8));
    out.write(languageCode.getBytes(StandardCharsets.UTF_8));
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- model part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(("Content-Disposition: form-data; name=\"model\"" + CRLF + CRLF)
        .getBytes(StandardCharsets.UTF_8));
    out.write("saarika:v2".getBytes(StandardCharsets.UTF_8));
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // end
    out.write(("--" + boundary + "--" + CRLF).getBytes(StandardCharsets.UTF_8));
    return out.toByteArray();
  }

  private static String guessContentType(String filename) {
    if (filename == null) return "audio/webm";
    String lower = filename.toLowerCase();
    if (lower.endsWith(".wav"))  return "audio/wav";
    if (lower.endsWith(".mp4"))  return "audio/mp4";
    if (lower.endsWith(".ogg"))  return "audio/ogg";
    if (lower.endsWith(".mp3"))  return "audio/mpeg";
    return "audio/webm";
  }
}
