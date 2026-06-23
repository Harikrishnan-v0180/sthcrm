package in.thebotcompany.sthcrm.ai.roleplay.tts;

import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.service.AiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Resolves the Gemini TTS voice name from a session's persisted language code and avatar gender.
 *
 * <p>All voice names come from {@link GeminiTtsProperties} (env-var-backed config) — never
 * from the frontend request or any derived/inferred signal.
 */
@Component
public class RolePlayVoiceResolver {

  private final GeminiTtsProperties properties;

  public RolePlayVoiceResolver(GeminiTtsProperties properties) {
    this.properties = properties;
  }

  /**
   * Returns the configured Gemini voice name for the given language and gender.
   *
   * @param languageCode  BCP-47 code from the persisted session (e.g. "en-IN")
   * @param avatarGender  MALE or FEMALE from the persisted session
   * @throws AiException  BAD_REQUEST if the language is not supported by Gemini TTS
   */
  public String resolve(String languageCode, AvatarGender avatarGender) {
    boolean female = avatarGender == AvatarGender.FEMALE;
    return switch (languageCode) {
      case "en-IN" -> female ? properties.englishFemaleVoice() : properties.englishMaleVoice();
      case "te-IN" -> female ? properties.teluguFemaleVoice() : properties.teluguMaleVoice();
      case "hi-IN" -> female ? properties.hindiFemaleVoice() : properties.hindiMaleVoice();
      default -> throw new AiException(
          "Gemini TTS is not configured for language: " + languageCode,
          HttpStatus.BAD_REQUEST);
    };
  }
}
