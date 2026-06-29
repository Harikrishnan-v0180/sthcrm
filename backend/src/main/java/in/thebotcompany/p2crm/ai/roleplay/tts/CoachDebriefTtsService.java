package in.thebotcompany.p2crm.ai.roleplay.tts;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefTurn;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachSpeaker;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachDebriefSessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachDebriefTurnRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.ai.service.AiException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Synthesises AI Coach Debrief turns using the exact Sarvam voice profile that
 * was stored when the original Role-Play session used TTS.
 *
 * <p>Security invariants (same as roleplay TTS):
 * <ul>
 *   <li>Text is read from the persisted {@code coach_debrief_turns} row — never
 *       accepted from the browser request body.</li>
 *   <li>Voice profile (provider, model, speaker, language) is read from the
 *       persisted {@code coach_debrief_sessions} row — the browser cannot override it.</li>
 *   <li>Only {@code COACH}-speaker turns may be synthesised.</li>
 *   <li>The Sarvam API key is never exposed in any response header or body.</li>
 * </ul>
 */
@Service
public class CoachDebriefTtsService {

  private static final Logger log = LoggerFactory.getLogger(CoachDebriefTtsService.class);

  private final CoachDebriefSessionRepository debriefRepo;
  private final CoachDebriefTurnRepository turnRepo;
  private final RolePlaySessionRepository sessionRepository;
  private final SarvamRolePlayTtsProvider sarvamProvider;
  private final SarvamVoiceResolver voiceResolver;
  private final SarvamVoicePaceResolver voicePaceResolver;

  public CoachDebriefTtsService(
      CoachDebriefSessionRepository debriefRepo,
      CoachDebriefTurnRepository turnRepo,
      RolePlaySessionRepository sessionRepository,
      SarvamRolePlayTtsProvider sarvamProvider,
      SarvamVoiceResolver voiceResolver,
      SarvamVoicePaceResolver voicePaceResolver) {
    this.debriefRepo = debriefRepo;
    this.turnRepo = turnRepo;
    this.sessionRepository = sessionRepository;
    this.sarvamProvider = sarvamProvider;
    this.voiceResolver = voiceResolver;
    this.voicePaceResolver = voicePaceResolver;
  }

  /**
   * Synthesises a stored COACH turn using the debrief's persisted voice profile.
   *
   * @param debriefId    the coach debrief session ID
   * @param turnId       the specific coach debrief turn to synthesise
   * @param employeeId   authenticated employee (ownership check)
   * @return WAV audio bytes ready for the browser
   * @throws AiException on any validation or provider error
   */
  @Transactional(readOnly = true)
  public GeneratedAudio generate(UUID debriefId, UUID turnId, UUID employeeId) {

    // 1. Load debrief — verify ownership
    CoachDebriefSession debrief = debriefRepo.findByIdAndEmployeeId(debriefId, employeeId)
        .orElseThrow(() -> new AiException("Coach debrief not found or access denied",
            HttpStatus.NOT_FOUND));

    // 2. Load the coach debrief turn
    CoachDebriefTurn turn = turnRepo.findById(turnId)
        .orElseThrow(() -> new AiException("Coach turn not found", HttpStatus.NOT_FOUND));

    // 3. Verify the turn belongs to this debrief (cross-debrief access guard)
    if (!turn.getDebriefSessionId().equals(debriefId)) {
      log.warn("[COACH-TTS] Cross-debrief access attempt: turnId={} debriefId={}", turnId, debriefId);
      throw new AiException("Coach turn not found", HttpStatus.NOT_FOUND);
    }

    // 4. Only COACH-speaker turns can be synthesised
    if (turn.getSpeaker() != CoachSpeaker.COACH) {
      throw new AiException("Only COACH turns can be synthesised via TTS", HttpStatus.BAD_REQUEST);
    }

    String text = turn.getText();
    if (text == null || text.isBlank()) {
      throw new AiException("Coach turn has no text to synthesise", HttpStatus.BAD_REQUEST);
    }

    // 5. Resolve the voice profile — prefer stored fields, fall back to source session
    String provider = debrief.getCoachVoiceProvider();
    String speaker  = debrief.getCoachVoiceSpeaker();
    String language = debrief.getCoachVoiceLanguage();

    if (provider == null || speaker == null) {
      // Debrief pre-dates the voice-profile feature or session never used TTS.
      // Compute from the original session's language + gender.
      RolePlaySession session = sessionRepository.findById(debrief.getRoleplaySessionId())
          .orElseThrow(() -> new AiException("Source session not found", HttpStatus.NOT_FOUND));
      language = voiceResolver.normalize(session.getLanguageCode());
      speaker  = voiceResolver.resolve(session.getLanguageCode(), session.getAvatarGender());
      provider = "sarvam";
      log.info("[COACH-TTS] voice profile absent — resolved fallback debriefId={} speaker={} lang={}",
          debriefId, speaker, language);
    }

    if (!"sarvam".equalsIgnoreCase(provider)) {
      throw new AiException(
          "Coach TTS is only available for Sarvam sessions (provider=" + provider + ")",
          HttpStatus.BAD_REQUEST);
    }

    if (!sarvamProvider.isConfigured()) {
      throw new AiException(
          "Sarvam TTS is not configured (SARVAM_API_KEY missing)",
          HttpStatus.SERVICE_UNAVAILABLE);
    }

    log.info("[COACH-TTS] debriefId={} turnId={} speaker={} lang={}", debriefId, turnId, speaker, language);

    return sarvamProvider.synthesiseWithSpeaker(text, language, speaker, debriefId, turnId);
  }
}
