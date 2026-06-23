package in.thebotcompany.sthcrm.ai.roleplay.tts;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Gemini TTS configuration for all role-play languages. Bound from {@code ai.gemini.tts.*}.
 *
 * <p>The API key must never appear in logs or exception messages.
 */
@ConfigurationProperties(prefix = "ai.gemini.tts")
public record GeminiTtsProperties(
    String apiKey,
    String model,

    String englishMaleVoice,
    String englishFemaleVoice,

    String teluguMaleVoice,
    String teluguFemaleVoice,

    String hindiMaleVoice,
    String hindiFemaleVoice,

    int sampleRate,
    int channels,
    int sampleSizeBits) {

  /** Returns true when all required configuration values are present. */
  public boolean isConfigured() {
    return apiKey != null && !apiKey.isBlank()
        && model != null && !model.isBlank()
        && englishMaleVoice != null && !englishMaleVoice.isBlank()
        && englishFemaleVoice != null && !englishFemaleVoice.isBlank()
        && teluguMaleVoice != null && !teluguMaleVoice.isBlank()
        && teluguFemaleVoice != null && !teluguFemaleVoice.isBlank()
        && hindiMaleVoice != null && !hindiMaleVoice.isBlank()
        && hindiFemaleVoice != null && !hindiFemaleVoice.isBlank();
  }

  @Override
  public String toString() {
    return "GeminiTtsProperties[model=" + model
        + ", englishMaleVoice=" + englishMaleVoice
        + ", englishFemaleVoice=" + englishFemaleVoice
        + ", teluguMaleVoice=" + teluguMaleVoice
        + ", teluguFemaleVoice=" + teluguFemaleVoice
        + ", hindiMaleVoice=" + hindiMaleVoice
        + ", hindiFemaleVoice=" + hindiFemaleVoice
        + ", sampleRate=" + sampleRate
        + ", channels=" + channels
        + ", sampleSizeBits=" + sampleSizeBits
        + ", apiKey=<redacted>]";
  }
}
