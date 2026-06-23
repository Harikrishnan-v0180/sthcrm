package in.thebotcompany.sthcrm.ai.roleplay.tts;

import in.thebotcompany.sthcrm.ai.service.AiException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Session-scoped TTS controller.
 *
 * <p>Security: the frontend supplies only the turn ID. All sensitive inputs
 * (text content, language code, voice selection) are loaded from the persisted
 * session — the frontend cannot override them. The API key is never exposed
 * to the browser.
 */
@RestController
@RequestMapping("/api/v1/roleplay")
public class RolePlaySessionTtsController {

  private static final Logger log = LoggerFactory.getLogger(RolePlaySessionTtsController.class);

  private static final Set<String> GEMINI_LANGUAGES = Set.of("en-IN", "te-IN", "hi-IN");

  @Value("${app.ai.tts.provider:browser}")
  private String ttsProvider;

  private final RolePlayTurnTtsService turnTtsService;
  private final RolePlayTtsService legacyTtsService;
  private final GeminiRolePlayTtsProvider geminiProvider;

  public RolePlaySessionTtsController(
      RolePlayTurnTtsService turnTtsService,
      RolePlayTtsService legacyTtsService,
      GeminiRolePlayTtsProvider geminiProvider) {
    this.turnTtsService = turnTtsService;
    this.legacyTtsService = legacyTtsService;
    this.geminiProvider = geminiProvider;
  }

  /**
   * Synthesises the AI customer turn identified by {@code turnId} and streams
   * a WAV file back to the browser.
   *
   * <p>POST /api/v1/roleplay/sessions/{sessionId}/tts
   * <br>Request body: {@code {"turnId": "<uuid>"}}
   * <br>Response: {@code audio/wav} binary, no JSON wrapper.
   */
  @PostMapping(value = "/sessions/{sessionId}/tts", produces = {"audio/mpeg", "audio/wav"})
  public ResponseEntity<byte[]> generateSpeech(
      @PathVariable UUID sessionId,
      @RequestBody RolePlayTtsRequest request,
      @AuthenticationPrincipal UUID currentUserId) {

    if (request == null || request.turnId() == null) {
      throw new ResponseStatusException(
          org.springframework.http.HttpStatus.BAD_REQUEST, "turnId is required");
    }

    try {
      GeneratedAudio audio = turnTtsService.generate(sessionId, request.turnId(), currentUserId);

      String filename = "audio/mpeg".equals(audio.mimeType())
          ? "roleplay-turn.mp3"
          : "roleplay-turn.wav";

      return ResponseEntity.ok()
          .contentType(MediaType.parseMediaType(audio.mimeType()))
          .cacheControl(CacheControl.noStore().mustRevalidate())
          .header("Content-Disposition", "inline; filename=\"" + filename + "\"")
          .contentLength(audio.bytes().length)
          .body(audio.bytes());

    } catch (AiException ex) {
      log.warn("[TTS] sessionId={} turnId={} failed: {}",
          sessionId, request.turnId(), ex.getMessage());
      throw new ResponseStatusException(ex.getStatus(), ex.getMessage());
    }
  }

  /**
   * Returns per-language TTS/STT availability without exposing any credentials.
   * GET /api/v1/roleplay/voice-capabilities
   */
  @GetMapping("/voice-capabilities")
  public ResponseEntity<VoiceCapabilitiesResponse> getCapabilities() {
    boolean geminiConfigured = geminiProvider.isConfigured();
    boolean sarvam = legacyTtsService.isSarvamConfigured();

    Map<String, LanguageCapabilities> languages = new LinkedHashMap<>();
    for (String lang : legacyTtsService.supportedLanguages()) {
      boolean isIndian = !lang.startsWith("en");
      boolean ttsAvail = GEMINI_LANGUAGES.contains(lang) ? geminiConfigured : (isIndian && sarvam);
      boolean sttAvail = isIndian && sarvam;
      languages.put(lang, new LanguageCapabilities(sttAvail, ttsAvail));
    }

    return ResponseEntity.ok(
        new VoiceCapabilitiesResponse(sarvam, geminiConfigured, languages));
  }

  public record VoiceCapabilitiesResponse(
      boolean sarvamConfigured,
      boolean geminiConfigured,
      Map<String, LanguageCapabilities> languages) {}

  public record LanguageCapabilities(boolean sttAvailable, boolean ttsAvailable) {}
}
