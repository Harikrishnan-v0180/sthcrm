package in.thebotcompany.p2crm.ai.roleplay.tts;

import in.thebotcompany.p2crm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.entity.Speaker;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.p2crm.ai.roleplay.service.RolePlaySessionService;
import in.thebotcompany.p2crm.ai.service.AiException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Orchestrates TTS synthesis for a persisted AI customer turn.
 *
 * <p>Supported providers (controlled by {@code app.ai.tts.provider}):
 * <ul>
 *   <li>{@code sarvam} — Sarvam Bulbul v3 Indian voices (returns WAV)</li>
 *   <li>{@code openai} — OpenAI TTS (gpt-4o-mini-tts, returns MP3)</li>
 *   <li>anything else — Gemini TTS (returns WAV), the legacy default</li>
 * </ul>
 * The frontend supplies only the turn ID — text, language, and voice are all
 * loaded from the persisted session, never from the request body.
 *
 * <p>On the first synthesis call for a session, the resolved voice profile
 * (provider, model, speaker, language, pace, codec) is persisted to the session
 * so that the AI Coach Debrief can reuse the exact same voice.
 */
@Service
public class RolePlayTurnTtsService {

  private static final Logger log = LoggerFactory.getLogger(RolePlayTurnTtsService.class);

  private final RolePlaySessionService sessionService;
  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayTurnRepository turnRepository;
  private final GeminiRolePlayTtsProvider geminiProvider;
  private final OpenAiRolePlayTtsProvider openAiTtsProvider;
  private final SarvamRolePlayTtsProvider sarvamProvider;
  private final SarvamVoiceResolver sarvamVoiceResolver;
  private final SarvamVoicePaceResolver sarvamVoicePaceResolver;
  private final TransactionTemplate txWrite;

  @Value("${app.ai.tts.provider:browser}")
  private String ttsProvider;

  public RolePlayTurnTtsService(
      RolePlaySessionService sessionService,
      RolePlaySessionRepository sessionRepository,
      RolePlayTurnRepository turnRepository,
      GeminiRolePlayTtsProvider geminiProvider,
      OpenAiRolePlayTtsProvider openAiTtsProvider,
      SarvamRolePlayTtsProvider sarvamProvider,
      SarvamVoiceResolver sarvamVoiceResolver,
      SarvamVoicePaceResolver sarvamVoicePaceResolver,
      PlatformTransactionManager txMgr) {
    this.sessionService = sessionService;
    this.sessionRepository = sessionRepository;
    this.turnRepository = turnRepository;
    this.geminiProvider = geminiProvider;
    this.openAiTtsProvider = openAiTtsProvider;
    this.sarvamProvider = sarvamProvider;
    this.sarvamVoiceResolver = sarvamVoiceResolver;
    this.sarvamVoicePaceResolver = sarvamVoicePaceResolver;
    this.txWrite = new TransactionTemplate(txMgr);
  }

  /**
   * Generates audio for the given AI customer turn.
   *
   * @param sessionId     the role-play session (ownership is verified)
   * @param turnId        the persisted AI customer turn to synthesise
   * @param currentUserId the authenticated employee (ownership check)
   * @return audio bytes with MIME type
   * @throws AiException on any provider or validation error
   */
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

    // 5. Route to configured TTS provider and persist the voice profile on first call.
    if ("sarvam".equalsIgnoreCase(ttsProvider)) {
      log.info("[TTS] using Sarvam Bulbul v3 for sessionId={} turnId={}", sessionId, turnId);
      GeneratedAudio audio = sarvamProvider.synthesise(text, languageCode, gender, sessionId, turnId);
      persistSarvamVoiceProfile(sessionId, languageCode, gender);
      return audio;
    }

    if ("openai".equalsIgnoreCase(ttsProvider)) {
      log.info("[TTS] using OpenAI TTS for sessionId={} turnId={}", sessionId, turnId);
      return openAiTtsProvider.synthesise(text, languageCode, gender, sessionId, turnId);
    }

    // Default: Gemini TTS (en-IN, te-IN, hi-IN).
    log.info("[TTS] using Gemini TTS for sessionId={} turnId={}", sessionId, turnId);
    return geminiProvider.synthesise(text, languageCode, gender, sessionId, turnId);
  }

  /**
   * Persists the Sarvam voice profile to the session if it has not been set yet.
   * Called after the first successful Sarvam synthesis so the AI Coach Debrief
   * can later copy the exact speaker from the session.
   */
  private void persistSarvamVoiceProfile(UUID sessionId, String languageCode, AvatarGender gender) {
    try {
      txWrite.execute(status -> {
        sessionRepository.findById(sessionId).ifPresent(s -> {
          if (s.getTtsProvider() == null) {
            String speaker = sarvamVoiceResolver.resolve(languageCode, gender);
            String normalizedLang = sarvamVoiceResolver.normalize(languageCode);
            double pace = sarvamVoicePaceResolver.resolve(speaker);
            s.setTtsProvider("sarvam");
            s.setTtsModel(sarvamProvider.getModel());
            s.setTtsSpeaker(speaker);
            s.setTtsLanguage(normalizedLang);
            s.setTtsPace(pace);
            s.setTtsAudioCodec(sarvamProvider.getOutputCodec());
            sessionRepository.save(s);
            log.info("[TTS] persisted voice profile sessionId={} speaker={} lang={}",
                sessionId, speaker, normalizedLang);
          }
        });
        return null;
      });
    } catch (Exception ex) {
      // Non-fatal: voice profile persistence failure must not break audio delivery.
      log.warn("[TTS] failed to persist voice profile sessionId={}: {}", sessionId, ex.getMessage());
    }
  }
}
