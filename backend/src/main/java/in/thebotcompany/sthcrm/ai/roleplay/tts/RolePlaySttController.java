package in.thebotcompany.sthcrm.ai.roleplay.tts;

import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/roleplay")
public class RolePlaySttController {

  private static final Logger log = LoggerFactory.getLogger(RolePlaySttController.class);

  private final RolePlaySttService sttService;
  private final OpenAiRolePlaySttService openAiSttService;

  @Value("${app.ai.stt.provider:mock}")
  private String sttProvider;

  public RolePlaySttController(
      RolePlaySttService sttService,
      OpenAiRolePlaySttService openAiSttService) {
    this.sttService = sttService;
    this.openAiSttService = openAiSttService;
  }

  /**
   * Returns false when the transcript clearly belongs to a different writing system than
   * the configured session language — Whisper hallucination rejection.
   *
   * English sessions: reject if > 10 % of letters are non-Latin (Telugu/Hindi/CJK/etc.).
   * Non-English sessions: accept anything (code-switching is normal).
   */
  private static boolean isScriptConsistentWithLanguage(String transcript, String languageCode) {
    if (languageCode == null || !languageCode.toLowerCase().startsWith("en")) {
      return true; // only enforce for English sessions
    }
    long letterCount = transcript.codePoints().filter(Character::isLetter).count();
    if (letterCount == 0) return true;
    long nonLatinCount = transcript.codePoints()
        .filter(cp -> Character.isLetter(cp) && cp > 0x02AF) // above extended-Latin
        .count();
    double nonLatinRatio = (double) nonLatinCount / letterCount;
    return nonLatinRatio < 0.10; // allow up to 10 % — e.g. loanwords written in native script
  }

  /**
   * Vocabulary/domain prompt sent to OpenAI Whisper to improve accuracy for real-estate
   * conversations. Language-specific terms are appended so Whisper stays on-domain.
   */
  private static String buildVocabularyHint(String languageCode) {
    String lang = languageCode != null ? languageCode.toLowerCase() : "en";
    String base = "Real estate sales conversation in India. "
        + "Terms: flat, villa, plot, BHK, square feet, square yards, EMI, loan, "
        + "registration, possession date, RERA, booking amount, floor plan, amenities, "
        + "clubhouse, gym, swimming pool, security deposit, maintenance, "
        + "lakh, crore, rupees, Sri Tirumala, Sri Tirumala Heights, Sri Tirumala Housing.";
    if (lang.startsWith("te")) {
      return base + " Telugu real estate terms: ఫ్లాట్, విల్లా, ప్లాట్, లక్ష, కోటి.";
    }
    if (lang.startsWith("hi")) {
      return base + " Hindi real estate terms: फ्लैट, विला, प्लॉट, लाख, करोड़.";
    }
    return base;
  }

  @GetMapping("/stt/status")
  public ResponseEntity<Map<String, Object>> status() {
    return ResponseEntity.ok(Map.of("available", sttService.isAvailable()));
  }

  @PostMapping("/stt/transcribe")
  public ResponseEntity<Map<String, Object>> transcribe(
      @RequestParam("audio") MultipartFile audio,
      @RequestParam(value = "languageCode", defaultValue = "te-IN") String languageCode) {

    if (audio == null || audio.isEmpty()) {
      return ResponseEntity.badRequest().body(Map.of("error", "audio is required"));
    }
    if (!sttService.isAvailable() && !"openai".equals(sttProvider)) {
      return ResponseEntity.status(503).body(Map.of("error", "STT service not configured"));
    }

    try {
      String filename = audio.getOriginalFilename() != null
          ? audio.getOriginalFilename() : "recording.webm";

      String transcript;
      if ("openai".equals(sttProvider)) {
        transcript = openAiSttService.transcribe(audio.getBytes(), filename, languageCode, null);
      } else {
        transcript = sttService.transcribe(audio.getBytes(), filename, languageCode);
      }

      if (transcript == null) {
        return ResponseEntity.status(422)
            .body(Map.of("error", "Could not transcribe audio"));
      }
      log.info("[ROLEPLAY-STT] provider={} lang={} bytes={}", sttProvider, languageCode, audio.getSize());
      return ResponseEntity.ok(Map.of("text", transcript));
    } catch (Exception ex) {
      log.error("[ROLEPLAY-STT] Controller error: {}", ex.getMessage(), ex);
      return ResponseEntity.status(500).body(Map.of("error", "Internal error"));
    }
  }

  /**
   * Session-scoped STT endpoint.
   * POST /api/v1/roleplay/sessions/{sessionId}/stt
   */
  @PostMapping("/sessions/{sessionId}/stt")
  public ResponseEntity<Map<String, Object>> sessionTranscribe(
      @PathVariable UUID sessionId,
      @RequestParam("audio") MultipartFile audio,
      @RequestParam(value = "languageCode", defaultValue = "te-IN") String languageCode,
      @RequestParam("idempotencyKey") String idempotencyKey,
      @AuthenticationPrincipal UUID currentUserId) {

    log.info("[ROLEPLAY-STT-SESSION] sessionId={} userId={} idempotencyKey={} lang={} bytes={}",
        sessionId, currentUserId, idempotencyKey, languageCode,
        audio != null ? audio.getSize() : 0);

    if (audio == null || audio.isEmpty()) {
      return ResponseEntity.badRequest()
          .body(Map.of("error", "audio is required", "accepted", false));
    }

    try {
      String filename = audio.getOriginalFilename() != null
          ? audio.getOriginalFilename() : "recording.webm";

      String transcript;
      String modelUsed;
      if ("openai".equals(sttProvider)) {
        transcript = openAiSttService.transcribe(audio.getBytes(), filename, languageCode,
            buildVocabularyHint(languageCode));
        modelUsed = transcript != null ? "openai" : "openai-failed";
      } else {
        transcript = sttService.transcribe(audio.getBytes(), filename, languageCode);
        modelUsed = "sarvam";
      }

      // Reject Whisper hallucinations: if the session is English but the transcript
      // contains Telugu/Hindi/other non-Latin script, it is noise-induced gibberish.
      if (transcript != null && !transcript.isBlank()
          && !isScriptConsistentWithLanguage(transcript, languageCode)) {
        log.warn("[ROLEPLAY-STT-SESSION] Rejecting hallucinated transcript (wrong script) "
            + "for lang={}: '{}'", languageCode,
            transcript.substring(0, Math.min(60, transcript.length())));
        transcript = null;
      }

      boolean accepted = transcript != null && !transcript.isBlank();

      log.info("[ROLEPLAY-STT-SESSION] sessionId={} accepted={} chars={}",
          sessionId, accepted, accepted ? transcript.length() : 0);

      return ResponseEntity.ok(Map.of(
          "text", accepted ? transcript : "",
          "model", modelUsed,
          "accepted", accepted));
    } catch (Exception ex) {
      log.error("[ROLEPLAY-STT-SESSION] Error for sessionId={}: {}", sessionId, ex.getMessage(), ex);
      return ResponseEntity.status(500)
          .body(Map.of("error", "Internal error", "accepted", false));
    }
  }
}
