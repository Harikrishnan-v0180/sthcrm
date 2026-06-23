package in.thebotcompany.sthcrm.ai.roleplay.tts;

import in.thebotcompany.sthcrm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.roleplay.entity.Speaker;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlaySessionService;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Orchestrates TTS synthesis for a persisted AI customer turn.
 *
 * <p>Supported providers (controlled by {@code app.ai.tts.provider}):
 * <ul>
 *   <li>{@code openai} — OpenAI TTS (gpt-4o-mini-tts, returns MP3)</li>
 *   <li>anything else — Gemini TTS (returns WAV), the legacy default</li>
 * </ul>
 * The frontend supplies only the turn ID — text, language, and voice are all
 * loaded from the persisted session, never from the request body.
 */
@Service
public class RolePlayTurnTtsService {

  private static final Logger log = LoggerFactory.getLogger(RolePlayTurnTtsService.class);

  private final RolePlaySessionService sessionService;
  private final RolePlayTurnRepository turnRepository;
  private final GeminiRolePlayTtsProvider geminiProvider;
  private final OpenAiRolePlayTtsProvider openAiTtsProvider;

  @Value("${app.ai.tts.provider:browser}")
  private String ttsProvider;

  public RolePlayTurnTtsService(
      RolePlaySessionService sessionService,
      RolePlayTurnRepository turnRepository,
      GeminiRolePlayTtsProvider geminiProvider,
      OpenAiRolePlayTtsProvider openAiTtsProvider) {
    this.sessionService = sessionService;
    this.turnRepository = turnRepository;
    this.geminiProvider = geminiProvider;
    this.openAiTtsProvider = openAiTtsProvider;
  }

  /**
   * Generates WAV audio for the given AI customer turn.
   *
   * @param sessionId     the role-play session (ownership is verified)
   * @param turnId        the persisted AI customer turn to synthesise
   * @param currentUserId the authenticated employee (ownership check)
   * @return WAV audio bytes
   * @throws AiException on any provider or validation error
   */
  @Transactional(readOnly = true)
  public GeneratedAudio generate(UUID sessionId, UUID turnId, UUID currentUserId) {
    // 1. Load session — throws 404 if not found or not owned by this employee
    SessionResponse session = sessionService.getSession(sessionId, currentUserId);

    // 2. Load the AI customer turn
    RolePlayTurn turn = turnRepository.findById(turnId)
        .orElseThrow(() -> new AiException("Turn not found", HttpStatus.NOT_FOUND));

    // 3. Verify turn belongs to this session (cross-session access guard)
    if (!turn.getSessionId().equals(sessionId)) {
      log.warn("[TTS] Cross-session access attempt: turnId={} does not belong to sessionId={}",
          turnId, sessionId);
      throw new AiException("Turn not found", HttpStatus.NOT_FOUND);
    }

    // 4. Only AI customer turns can be synthesised
    if (turn.getSpeaker() != Speaker.CUSTOMER) {
      throw new AiException(
          "Only AI customer turns can be synthesised via TTS",
          HttpStatus.BAD_REQUEST);
    }

    String text = turn.getText();
    if (text == null || text.isBlank()) {
      throw new AiException("Turn has no text to synthesise", HttpStatus.BAD_REQUEST);
    }

    String languageCode = session.languageCode();
    AvatarGender gender = session.avatarGender();

    log.info("[TTS] sessionId={} turnId={} lang={} gender={} provider={}",
        sessionId, turnId, languageCode, gender, ttsProvider);

    // 5. Route to the configured TTS provider.
    if ("openai".equalsIgnoreCase(ttsProvider)) {
      log.info("[TTS] using OpenAI TTS provider for sessionId={} turnId={}", sessionId, turnId);
      return openAiTtsProvider.synthesise(text, languageCode, gender, sessionId, turnId);
    }

    // Default: Gemini TTS (en-IN, te-IN, hi-IN).
    // RolePlayVoiceResolver throws BAD_REQUEST for unknown/unsupported languages.
    log.info("[TTS] using Gemini TTS provider for sessionId={} turnId={}", sessionId, turnId);
    return geminiProvider.synthesise(text, languageCode, gender, sessionId, turnId);
  }
}
