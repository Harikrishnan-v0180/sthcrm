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
public class OpenAiRolePlaySttService {

  private static final Logger log = LoggerFactory.getLogger(OpenAiRolePlaySttService.class);
  private static final String OPENAI_TRANSCRIPTIONS_URL = "https://api.openai.com/v1/audio/transcriptions";

  @Value("${app.ai.openai.api-key:}")
  private String openAiApiKey;

  @Value("${app.ai.openai.stt.model:gpt-4o-mini-transcribe}")
  private String primaryModel;

  @Value("${app.ai.openai.stt.fallback-model:gpt-4o-transcribe}")
  private String fallbackModel;

  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;

  public OpenAiRolePlaySttService(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(15))
        .build();
  }

  public boolean isAvailable() {
    return openAiApiKey != null && !openAiApiKey.isBlank();
  }

  /**
   * Transcribe audio bytes to text using OpenAI Whisper/GPT-4o STT.
   *
   * @param audioBytes     raw audio (WebM/WAV/MP4 — browser MediaRecorder output)
   * @param filename       filename hint including extension (e.g. "recording.webm")
   * @param languageCode   BCP-47 code, e.g. "te-IN" — only the first 2 chars are sent to OpenAI
   * @param vocabularyHint optional prompt to guide transcription vocabulary; may be null/blank
   * @return transcript string, or null on failure
   */
  public String transcribe(byte[] audioBytes, String filename, String languageCode, String vocabularyHint) {
    if (!isAvailable()) {
      log.warn("[ROLEPLAY-STT-OPENAI] OpenAI API key not configured — skipping transcription");
      return null;
    }
    String effectiveFilename = filename != null ? filename : "audio.webm";
    String langCode = extractTwoCharLang(languageCode);

    log.info("[ROLEPLAY-STT-OPENAI] Starting transcription: model={} lang={} bytes={}",
        primaryModel, langCode, audioBytes.length);

    try {
      String transcript = callOpenAiAsr(audioBytes, effectiveFilename, langCode, vocabularyHint, primaryModel);
      if (transcript != null && !transcript.isBlank()) {
        return transcript;
      }
      log.warn("[ROLEPLAY-STT-OPENAI] Primary model '{}' returned empty transcript — trying fallback '{}'",
          primaryModel, fallbackModel);
      transcript = callOpenAiAsr(audioBytes, effectiveFilename, langCode, vocabularyHint, fallbackModel);
      if (transcript == null || transcript.isBlank()) {
        log.warn("[ROLEPLAY-STT-OPENAI] Fallback model '{}' also returned empty transcript", fallbackModel);
        return null;
      }
      return transcript;
    } catch (Exception ex) {
      log.error("[ROLEPLAY-STT-OPENAI] Unexpected error: {}", ex.getMessage(), ex);
      return null;
    }
  }

  private String callOpenAiAsr(
      byte[] audioBytes, String filename, String langCode, String vocabularyHint, String model)
      throws Exception {

    String boundary = "----OpenAiSttBoundary" + UUID.randomUUID().toString().replace("-", "");
    String contentType = guessContentType(filename);
    byte[] body = buildMultipart(boundary, audioBytes, filename, contentType, langCode, model, vocabularyHint);

    log.info("[ROLEPLAY-STT-OPENAI] Sending multipart request to OpenAI: model={} lang={} body={}b",
        model, langCode, body.length);

    HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create(OPENAI_TRANSCRIPTIONS_URL))
        .header("Authorization", "Bearer " + openAiApiKey)
        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
        .POST(HttpRequest.BodyPublishers.ofByteArray(body))
        .timeout(Duration.ofSeconds(60))
        .build();

    HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

    if (response.statusCode() != 200) {
      log.error("[ROLEPLAY-STT-OPENAI] HTTP {} from OpenAI: {}",
          response.statusCode(),
          response.body().substring(0, Math.min(300, response.body().length())));
      return null;
    }

    // response_format=text returns plain text body, not JSON
    String transcript = response.body();
    if (transcript == null) {
      return null;
    }
    transcript = transcript.trim();

    if (transcript.isBlank()) {
      log.warn("[ROLEPLAY-STT-OPENAI] model='{}' returned blank transcript", model);
      return null;
    }

    log.info("[ROLEPLAY-STT-OPENAI] model='{}' lang='{}' chars={} preview='{}'",
        model, langCode, transcript.length(),
        transcript.substring(0, Math.min(80, transcript.length())));
    return transcript;
  }

  private byte[] buildMultipart(
      String boundary,
      byte[] audio,
      String filename,
      String contentType,
      String langCode,
      String model,
      String vocabularyHint)
      throws Exception {

    ByteArrayOutputStream out = new ByteArrayOutputStream();
    final String CRLF = "\r\n";

    // -- file part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"" + CRLF)
            .getBytes(StandardCharsets.UTF_8));
    out.write(("Content-Type: " + contentType + CRLF + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(audio);
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- model part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"model\"" + CRLF + CRLF)
            .getBytes(StandardCharsets.UTF_8));
    out.write(model.getBytes(StandardCharsets.UTF_8));
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- language part (2-char ISO 639-1 code)
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"language\"" + CRLF + CRLF)
            .getBytes(StandardCharsets.UTF_8));
    out.write(langCode.getBytes(StandardCharsets.UTF_8));
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- response_format part
    out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"response_format\"" + CRLF + CRLF)
            .getBytes(StandardCharsets.UTF_8));
    out.write("text".getBytes(StandardCharsets.UTF_8));
    out.write(CRLF.getBytes(StandardCharsets.UTF_8));

    // -- prompt part (vocabulary hint) — only included if non-blank
    if (vocabularyHint != null && !vocabularyHint.isBlank()) {
      out.write(("--" + boundary + CRLF).getBytes(StandardCharsets.UTF_8));
      out.write(
          ("Content-Disposition: form-data; name=\"prompt\"" + CRLF + CRLF)
              .getBytes(StandardCharsets.UTF_8));
      out.write(vocabularyHint.getBytes(StandardCharsets.UTF_8));
      out.write(CRLF.getBytes(StandardCharsets.UTF_8));
    }

    // end boundary
    out.write(("--" + boundary + "--" + CRLF).getBytes(StandardCharsets.UTF_8));
    return out.toByteArray();
  }

  /**
   * Extract the first 2 characters of a BCP-47 language code.
   * "te-IN" -> "te", "hi" -> "hi", null -> "en"
   */
  private static String extractTwoCharLang(String languageCode) {
    if (languageCode == null || languageCode.isBlank()) {
      return "en";
    }
    String trimmed = languageCode.trim();
    return trimmed.length() >= 2 ? trimmed.substring(0, 2).toLowerCase() : trimmed.toLowerCase();
  }

  private static String guessContentType(String filename) {
    if (filename == null) return "audio/webm";
    String lower = filename.toLowerCase();
    if (lower.endsWith(".wav")) return "audio/wav";
    if (lower.endsWith(".mp4")) return "audio/mp4";
    if (lower.endsWith(".ogg")) return "audio/ogg";
    if (lower.endsWith(".mp3")) return "audio/mpeg";
    return "audio/webm";
  }
}
