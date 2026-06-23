package in.thebotcompany.sthcrm.ai.roleplay.tts;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Validates Gemini TTS configuration at startup for all enabled role-play languages
 * (en-IN, te-IN, hi-IN).
 *
 * <p>Logs a clear warning (not a crash) if any required value is missing, so
 * developers know immediately why voice audio will not work without making a live request.
 */
@Component
public class GeminiTtsStartupValidator {

  private static final Logger log = LoggerFactory.getLogger(GeminiTtsStartupValidator.class);

  private final GeminiTtsProperties properties;

  public GeminiTtsStartupValidator(GeminiTtsProperties properties) {
    this.properties = properties;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void validate() {
    log.info("[GEMINI-TTS] Validating role-play TTS configuration (en-IN, te-IN, hi-IN)");

    boolean valid = true;

    if (properties.apiKey() == null || properties.apiKey().isBlank()) {
      log.error("[GEMINI-TTS] GEMINI_API_KEY is not set — voice audio will fail at runtime");
      valid = false;
    }
    if (properties.model() == null || properties.model().isBlank()) {
      log.error("[GEMINI-TTS] GEMINI_TTS_MODEL is not set — voice audio will fail at runtime");
      valid = false;
    }
    if (properties.englishMaleVoice() == null || properties.englishMaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_EN_MALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.englishFemaleVoice() == null || properties.englishFemaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_EN_FEMALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.teluguMaleVoice() == null || properties.teluguMaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_TE_MALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.teluguFemaleVoice() == null || properties.teluguFemaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_TE_FEMALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.hindiMaleVoice() == null || properties.hindiMaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_HI_MALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.hindiFemaleVoice() == null || properties.hindiFemaleVoice().isBlank()) {
      log.error("[GEMINI-TTS] ROLEPLAY_HI_FEMALE_GEMINI_VOICE is not set");
      valid = false;
    }
    if (properties.sampleRate() != 24000) {
      log.warn("[GEMINI-TTS] GEMINI_TTS_SAMPLE_RATE={} (expected 24000 for Gemini output)",
          properties.sampleRate());
    }
    if (properties.channels() != 1) {
      log.warn("[GEMINI-TTS] GEMINI_TTS_CHANNELS={} (expected 1 for mono Gemini output)",
          properties.channels());
    }
    if (properties.sampleSizeBits() != 16) {
      log.warn("[GEMINI-TTS] GEMINI_TTS_SAMPLE_SIZE_BITS={} (expected 16 for Gemini output)",
          properties.sampleSizeBits());
    }

    if (valid) {
      log.info("[GEMINI-TTS] Configuration OK — model={} en=[{}/{}] te=[{}/{}] hi=[{}/{}]",
          properties.model(),
          properties.englishMaleVoice(), properties.englishFemaleVoice(),
          properties.teluguMaleVoice(), properties.teluguFemaleVoice(),
          properties.hindiMaleVoice(), properties.hindiFemaleVoice());
    }
  }
}
