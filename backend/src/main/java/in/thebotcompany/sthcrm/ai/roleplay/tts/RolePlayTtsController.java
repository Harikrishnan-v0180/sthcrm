package in.thebotcompany.sthcrm.ai.roleplay.tts;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay/tts")
public class RolePlayTtsController {

  private static final Logger log = LoggerFactory.getLogger(RolePlayTtsController.class);
  private static final int MAX_TEXT_CHARS = 1000;

  private final RolePlayTtsService ttsService;

  public RolePlayTtsController(RolePlayTtsService ttsService) {
    this.ttsService = ttsService;
  }

  @PostMapping("/synthesize")
  public ResponseEntity<?> synthesize(@RequestBody TtsSynthesizeRequest req) {
    if (req == null || req.text() == null || req.text().isBlank()) {
      return ResponseEntity.badRequest().body("text is required");
    }
    if (req.languageCode() == null || req.languageCode().isBlank()) {
      return ResponseEntity.badRequest().body("languageCode is required");
    }

    String text = req.text().length() > MAX_TEXT_CHARS
        ? req.text().substring(0, MAX_TEXT_CHARS) : req.text();
    String gender = req.gender() != null ? req.gender() : "FEMALE";

    try {
      RolePlayTtsService.TtsResult result = ttsService.synthesize(text, req.languageCode(), gender);
      if (result == null || result.audio() == null || result.audio().length == 0) {
        log.debug("TTS synthesize: no cloud provider configured, returning 204");
        return ResponseEntity.noContent().build();
      }
      return ResponseEntity.ok()
          .contentType(MediaType.parseMediaType(result.mimeType()))
          .header("Cache-Control", "private, max-age=3600")
          .body(result.audio());
    } catch (Exception ex) {
      log.error("TTS synthesis failed: {}", ex.getMessage(), ex);
      return ResponseEntity.noContent().build();
    }
  }
}
