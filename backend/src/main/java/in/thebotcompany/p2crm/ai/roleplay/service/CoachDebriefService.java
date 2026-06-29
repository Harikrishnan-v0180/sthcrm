package in.thebotcompany.p2crm.ai.roleplay.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefStatus;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachIntentClassifier.Classification;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachIntentClassifier.Intent;
import in.thebotcompany.p2crm.ai.roleplay.service.EmployeeUnderstandingClassifier.Understanding;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefTurn;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachSpeaker;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachStage;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachTurnType;
import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayCategoryScore;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayPersona;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachDebriefSessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachDebriefTurnRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachRetryAttemptRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.p2crm.ai.roleplay.tts.SarvamVoicePaceResolver;
import in.thebotcompany.p2crm.ai.roleplay.tts.SarvamVoiceResolver;
import in.thebotcompany.p2crm.ai.roleplay.service.RetryTurnScoringService.RetryScore;
import in.thebotcompany.p2crm.ai.roleplay.service.WeakTurnDetectionService.WeakTurn;
import in.thebotcompany.p2crm.ai.service.AiException;
import in.thebotcompany.p2crm.projects.entity.Project;
import in.thebotcompany.p2crm.projects.repo.ProjectRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class CoachDebriefService {

  private static final Logger log = LoggerFactory.getLogger(CoachDebriefService.class);

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayEvaluationRepository evaluationRepository;
  private final RolePlayTurnRepository turnRepository;
  private final RolePlayCategoryScoreRepository categoryScoreRepository;
  private final RolePlayScenarioRepository scenarioRepository;
  private final RolePlayPersonaRepository personaRepository;
  private final ProjectRepository projectRepository;
  private final CoachDebriefSessionRepository debriefSessionRepository;
  private final CoachDebriefTurnRepository debriefTurnRepository;
  private final CoachRetryAttemptRepository retryAttemptRepository;
  private final WeakTurnDetectionService weakTurnDetectionService;
  private final CoachPromptBuilder promptBuilder;
  private final CoachIntentClassifier intentClassifier;
  private final EmployeeUnderstandingClassifier understandingClassifier;
  private final RetryTurnScoringService retryTurnScoringService;
  private final SarvamVoiceResolver sarvamVoiceResolver;
  private final SarvamVoicePaceResolver sarvamVoicePaceResolver;
  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;
  private final TransactionTemplate txWrite;
  private final TransactionTemplate txRead;

  @Value("${app.ai.openai.api-key:}")
  private String openAiApiKey;

  @Value("${app.ai.openai.coach.model:gpt-4.1-mini-2025-04-14}")
  private String coachModel;

  @Value("${app.ai.tts.provider:browser}")
  private String ttsSarvamProviderName;

  @Value("${app.ai.tts.sarvam.model:bulbul:v3}")
  private String sarvamModel;

  @Value("${app.ai.tts.sarvam.output-codec:wav}")
  private String sarvamOutputCodec;

  public CoachDebriefService(
      RolePlaySessionRepository sessionRepository,
      RolePlayEvaluationRepository evaluationRepository,
      RolePlayTurnRepository turnRepository,
      RolePlayCategoryScoreRepository categoryScoreRepository,
      RolePlayScenarioRepository scenarioRepository,
      RolePlayPersonaRepository personaRepository,
      ProjectRepository projectRepository,
      CoachDebriefSessionRepository debriefSessionRepository,
      CoachDebriefTurnRepository debriefTurnRepository,
      CoachRetryAttemptRepository retryAttemptRepository,
      WeakTurnDetectionService weakTurnDetectionService,
      CoachPromptBuilder promptBuilder,
      CoachIntentClassifier intentClassifier,
      EmployeeUnderstandingClassifier understandingClassifier,
      RetryTurnScoringService retryTurnScoringService,
      SarvamVoiceResolver sarvamVoiceResolver,
      SarvamVoicePaceResolver sarvamVoicePaceResolver,
      ObjectMapper objectMapper,
      PlatformTransactionManager txMgr) {
    this.sessionRepository = sessionRepository;
    this.evaluationRepository = evaluationRepository;
    this.turnRepository = turnRepository;
    this.categoryScoreRepository = categoryScoreRepository;
    this.scenarioRepository = scenarioRepository;
    this.personaRepository = personaRepository;
    this.projectRepository = projectRepository;
    this.debriefSessionRepository = debriefSessionRepository;
    this.debriefTurnRepository = debriefTurnRepository;
    this.retryAttemptRepository = retryAttemptRepository;
    this.weakTurnDetectionService = weakTurnDetectionService;
    this.promptBuilder = promptBuilder;
    this.intentClassifier = intentClassifier;
    this.understandingClassifier = understandingClassifier;
    this.retryTurnScoringService = retryTurnScoringService;
    this.sarvamVoiceResolver = sarvamVoiceResolver;
    this.sarvamVoicePaceResolver = sarvamVoicePaceResolver;
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(30)).build();
    this.txWrite = new TransactionTemplate(txMgr);
    this.txRead = new TransactionTemplate(txMgr);
    this.txRead.setReadOnly(true);
  }

  // ── Public records ─────────────────────────────────────────────────────────

  public record CoachReply(
      String spokenReply,
      String coachIntent,
      CoachStage nextStage,
      String employeeUnderstanding,
      String primaryIssue,
      String relatedRoleplayTurnId,
      boolean shouldRequestRetry,
      boolean shouldShowExample,
      boolean shouldEndDebrief,
      /** True when the LLM was unavailable and a deterministic fallback was used. */
      boolean fallbackUsed
  ) {}

  public record DebriefState(
      CoachDebriefSession debrief,
      List<CoachDebriefTurn> turns,
      List<WeakTurn> weakTurns,
      WeakTurn selectedWeakTurn,
      Optional<CoachRetryAttempt> latestRetry
  ) {}

  // ── Private phase-result records ───────────────────────────────────────────

  private record CreatePhaseResult(
      RolePlaySession session,
      RolePlayEvaluation evaluation,
      List<RolePlayTurn> roleplayTurns,
      List<WeakTurn> weakTurns,
      CoachDebriefSession debrief,
      boolean wasExisting
  ) {}

  private record ReflectionPhase1Result(
      UUID tenantId,
      int nextSeq,
      CoachDebriefTurn empTurn
  ) {}

  // ── Create / Get ───────────────────────────────────────────────────────────

  // Not @Transactional: Phase 1 and Phase 3 each commit independently so the
  // Gemini HTTP call in Phase 2 never holds an open DB connection.
  public DebriefState createOrGetDebrief(UUID roleplaySessionId, UUID employeeId) {

    // Phase 1: validate session + find-or-create the debrief record (committed TX)
    CreatePhaseResult phase1;
    try {
      phase1 = txWrite.execute(status -> {
        RolePlaySession session = sessionRepository.findById(roleplaySessionId)
            .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));

        if (!session.getEmployeeId().equals(employeeId)) {
          throw new AiException("Access denied", HttpStatus.FORBIDDEN);
        }
        if (session.getStatus() != RolePlayStatus.COMPLETED) {
          throw new AiException("Session must be completed before starting coach debrief",
              HttpStatus.BAD_REQUEST);
        }
        if (session.getEvaluationStatus() != EvaluationStatus.COMPLETED) {
          throw new AiException("Evaluation must be completed before starting coach debrief",
              HttpStatus.BAD_REQUEST);
        }

        Optional<CoachDebriefSession> existing = debriefSessionRepository
            .findByRoleplaySessionId(roleplaySessionId);
        if (existing.isPresent()) {
          return new CreatePhaseResult(session, null, null, null, existing.get(), true);
        }

        RolePlayEvaluation evaluation = evaluationRepository.findBySessionId(roleplaySessionId)
            .orElseThrow(() -> new AiException("Evaluation not found", HttpStatus.NOT_FOUND));
        List<RolePlayTurn> roleplayTurns = turnRepository
            .findBySessionIdOrderBySequenceNumber(roleplaySessionId);
        List<WeakTurn> weakTurns = weakTurnDetectionService.detectWeakTurns(evaluation, roleplayTurns);

        CoachDebriefSession debrief = new CoachDebriefSession();
        debrief.setTenantId(session.getTenantId());
        debrief.setRoleplaySessionId(roleplaySessionId);
        debrief.setEmployeeId(employeeId);
        debrief.setStatus(CoachDebriefStatus.ACTIVE);
        debrief.setLanguageCode(session.getLanguageCode());
        debrief.setCurrentStage(CoachStage.OPENING);
        debrief.setStartedAt(Instant.now());
        if (!weakTurns.isEmpty()) {
          debrief.setSelectedWeakTurnId(weakTurns.get(0).turnId());
        }
        copyVoiceProfile(session, debrief);
        CoachDebriefSession saved = debriefSessionRepository.save(debrief);
        return new CreatePhaseResult(session, evaluation, roleplayTurns, weakTurns, saved, false);
      });
    } catch (DataIntegrityViolationException e) {
      log.warn("[COACH-DEBRIEF] Concurrent creation race for session {}, loading existing",
          roleplaySessionId);
      CoachDebriefSession existing = debriefSessionRepository
          .findByRoleplaySessionId(roleplaySessionId)
          .orElseThrow(() -> new AiException(
              "Coach debrief creation failed unexpectedly", HttpStatus.INTERNAL_SERVER_ERROR));
      RolePlaySession session = sessionRepository.findById(roleplaySessionId)
          .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
      return buildDebriefState(existing, session);
    }

    if (phase1.wasExisting()) {
      return buildDebriefState(phase1.debrief(), phase1.session());
    }

    // Phase 2: generate opening message OUTSIDE any transaction
    WeakTurn firstWeak = phase1.weakTurns().isEmpty() ? null : phase1.weakTurns().get(0);
    CoachReply opening = generateCoachReply(
        phase1.session(), phase1.evaluation(), phase1.roleplayTurns(),
        firstWeak, List.of(), null, true, CoachStage.OPENING, List.of());

    // Phase 3: persist the opening turn + advance stage (separate committed TX)
    final CoachDebriefSession savedDebrief = phase1.debrief();
    final RolePlaySession savedSession = phase1.session();
    if (firstWeak != null) {
      txWrite.execute(status -> {
        CoachDebriefTurn openingTurn = new CoachDebriefTurn();
        openingTurn.setTenantId(savedSession.getTenantId());
        openingTurn.setDebriefSessionId(savedDebrief.getId());
        openingTurn.setSpeaker(CoachSpeaker.COACH);
        openingTurn.setTurnType(CoachTurnType.COACH_OPENING);
        openingTurn.setText(opening.spokenReply());
        openingTurn.setRelatedRoleplayTurnId(firstWeak.turnId());
        openingTurn.setSequenceNumber(1);
        debriefTurnRepository.save(openingTurn);

        CoachDebriefSession d = debriefSessionRepository.findById(savedDebrief.getId()).orElse(null);
        if (d != null) {
          CoachStage nextStage = opening.nextStage() != null ? opening.nextStage() : CoachStage.EVIDENCE_REVIEW;
          d.setCurrentStage(nextStage);
          d.setAskedQuestionsJson(appendAskedQuestion(null, opening.spokenReply()));
          debriefSessionRepository.save(d);
        }
        return null;
      });
    }

    // Reload to get the stage update Phase 3 just committed
    CoachDebriefSession freshDebrief = debriefSessionRepository.findById(savedDebrief.getId())
        .orElse(savedDebrief);
    return buildDebriefState(freshDebrief, savedSession);
  }

  @Transactional(readOnly = true)
  public DebriefState getDebrief(UUID roleplaySessionId, UUID employeeId) {
    CoachDebriefSession debrief = debriefSessionRepository
        .findByRoleplaySessionId(roleplaySessionId)
        .orElseThrow(() -> new AiException("Coach debrief not found. Create one first.",
            HttpStatus.NOT_FOUND));
    if (!debrief.getEmployeeId().equals(employeeId)) {
      throw new AiException("Access denied", HttpStatus.FORBIDDEN);
    }
    RolePlaySession session = sessionRepository.findById(roleplaySessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    return buildDebriefState(debrief, session);
  }

  @Transactional(readOnly = true)
  public List<WeakTurn> getWeakTurns(UUID roleplaySessionId, UUID employeeId) {
    RolePlaySession session = sessionRepository.findById(roleplaySessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    if (!session.getEmployeeId().equals(employeeId)) {
      throw new AiException("Access denied", HttpStatus.FORBIDDEN);
    }
    RolePlayEvaluation evaluation = evaluationRepository.findBySessionId(roleplaySessionId)
        .orElseThrow(() -> new AiException("Evaluation not found", HttpStatus.NOT_FOUND));
    List<RolePlayTurn> turns = turnRepository.findBySessionIdOrderBySequenceNumber(roleplaySessionId);
    return weakTurnDetectionService.detectWeakTurns(evaluation, turns);
  }

  // ── Process employee reflection ────────────────────────────────────────────
  // Not @Transactional: loads data + calls Gemini HTTP without holding a DB
  // connection, then commits both turns atomically in a single txWrite phase.

  public List<CoachDebriefTurn> processReflection(
      UUID debriefId, UUID employeeId, String reflectionText,
      String requestedCategory, String idempotencyKey) {

    // Verify ownership first (matches original behaviour; prevents probing)
    CoachDebriefSession debrief = debriefSessionRepository.findByIdAndEmployeeId(debriefId, employeeId)
        .orElseThrow(() -> new AiException("Debrief not found or access denied", HttpStatus.NOT_FOUND));

    // Reject new turns on a completed debrief.
    if (debrief.getStatus() == CoachDebriefStatus.COMPLETED) {
      throw new AiException(
          "This coaching session is already completed. Reopen it to continue.",
          HttpStatus.CONFLICT);
    }

    // Idempotency check
    if (idempotencyKey != null) {
      Optional<CoachDebriefTurn> existing = debriefTurnRepository
          .findByDebriefSessionIdAndIdempotencyKey(debriefId, idempotencyKey);
      if (existing.isPresent()) {
        log.info("[COACH-DEBRIEF] Idempotent reflection replay debriefId={}", debriefId);
        return debriefTurnRepository.findByDebriefSessionIdOrderBySequenceNumber(debriefId)
            .stream().filter(t -> t.getSpeaker() == CoachSpeaker.COACH
                || (t.getIdempotencyKey() != null && t.getIdempotencyKey().equals(idempotencyKey)))
            .toList();
      }
    }

    int nextSeq = debriefTurnRepository.countByDebriefSessionId(debriefId) + 1;

    // Load everything needed for the Gemini call (lightweight reads, no TX held)
    RolePlaySession session = sessionRepository.findById(debrief.getRoleplaySessionId())
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    RolePlayEvaluation evaluation = evaluationRepository
        .findBySessionId(debrief.getRoleplaySessionId())
        .orElseThrow(() -> new AiException("Evaluation not found", HttpStatus.NOT_FOUND));
    List<RolePlayTurn> roleplayTurns = turnRepository
        .findBySessionIdOrderBySequenceNumber(debrief.getRoleplaySessionId());
    List<CoachDebriefTurn> history = debriefTurnRepository
        .findByDebriefSessionIdOrderBySequenceNumber(debriefId);
    WeakTurn selectedWeak = resolveSelectedWeakTurn(debrief, evaluation, roleplayTurns);

    CoachStage currentStage = debrief.getCurrentStage() != null
        ? debrief.getCurrentStage() : CoachStage.OPENING;
    List<String> askedQuestions = parseAskedQuestions(debrief.getAskedQuestionsJson());

    // Classify intent BEFORE the LLM call so the prompt carries explicit intent context.
    Classification classification = intentClassifier.classify(reflectionText, requestedCategory);
    String effectiveCategory = classification.requestedCategory();

    // Classify employee understanding to drive stage-aware question generation.
    Understanding understanding = understandingClassifier.classify(reflectionText);
    int reflectionCount = debrief.getReflectionCount();

    log.info("[COACH-DEBRIEF] debriefId={} intent={} understanding={} reflectionCount={} "
        + "requestedCategory={} historyTurns={} stage={}",
        debriefId, classification.intent(), understanding, reflectionCount,
        effectiveCategory, history.size(), currentStage);

    // OpenAI HTTP call — no DB connection held
    CoachReply reply = generateCoachReply(session, evaluation, roleplayTurns,
        selectedWeak, history, reflectionText, false, currentStage, askedQuestions,
        classification, understanding, reflectionCount);

    // Gate 1: LLM must not advance to COMPLETED unless it arrived from NEXT_ACTION
    // with at least one employee reflection already persisted.
    CoachStage rawNextStage = reply.nextStage();
    if (rawNextStage == CoachStage.COMPLETED && !canCompleteGate(currentStage, history)) {
      log.info("[COACH-DEBRIEF] Clamping premature nextStage=COMPLETED to {} (canComplete=false)", currentStage);
      rawNextStage = currentStage;
    }

    // Gate 2: Force DIAGNOSIS after max reflection questions (max=2) or when the
    // employee's understanding clearly warrants it.
    if (currentStage == CoachStage.REFLECTION && rawNextStage == CoachStage.REFLECTION) {
      boolean maxReached = reflectionCount >= 2;
      boolean readyToAdvance = understanding == Understanding.UNDERSTANDS_MISTAKE
          || understanding == Understanding.LACKS_PROJECT_KNOWLEDGE
          || understanding == Understanding.MADE_AN_ASSUMPTION;
      if (maxReached || readyToAdvance) {
        log.info("[COACH-DEBRIEF] Forcing nextStage=DIAGNOSIS "
            + "(reflectionCount={} understanding={} maxReached={} readyToAdvance={})",
            reflectionCount, understanding, maxReached, readyToAdvance);
        rawNextStage = CoachStage.DIAGNOSIS;
      }
    }

    final CoachStage resolvedNextStage = rawNextStage;

    // Commit both turns + stage update atomically
    final int seq = nextSeq;
    final CoachDebriefSession debriefRef = debrief;
    final String finalCategory = effectiveCategory;
    final int currentReflectionCount = reflectionCount;
    return txWrite.execute(status -> {
      CoachDebriefTurn empTurn = new CoachDebriefTurn();
      empTurn.setTenantId(debriefRef.getTenantId());
      empTurn.setDebriefSessionId(debriefId);
      empTurn.setSpeaker(CoachSpeaker.EMPLOYEE);
      empTurn.setTurnType(CoachTurnType.EMPLOYEE_REFLECTION);
      empTurn.setText(reflectionText);
      empTurn.setSequenceNumber(seq);
      empTurn.setIdempotencyKey(idempotencyKey);
      empTurn.setRequestedCategory(finalCategory);
      CoachDebriefTurn savedEmpTurn = debriefTurnRepository.save(empTurn);

      CoachTurnType coachTurnType = mapIntentToTurnType(reply.coachIntent());
      CoachDebriefTurn coachTurn = new CoachDebriefTurn();
      coachTurn.setTenantId(debriefRef.getTenantId());
      coachTurn.setDebriefSessionId(debriefId);
      coachTurn.setSpeaker(CoachSpeaker.COACH);
      coachTurn.setTurnType(coachTurnType);
      coachTurn.setText(reply.spokenReply());
      coachTurn.setRequestedCategory(finalCategory);
      coachTurn.setCoachIntent(reply.coachIntent());
      if (reply.relatedRoleplayTurnId() != null && !reply.relatedRoleplayTurnId().isBlank()) {
        try { coachTurn.setRelatedRoleplayTurnId(UUID.fromString(reply.relatedRoleplayTurnId())); }
        catch (IllegalArgumentException ignored) {}
      }
      coachTurn.setSequenceNumber(seq + 1);
      CoachDebriefTurn savedCoachTurn = debriefTurnRepository.save(coachTurn);

      // Do not advance stage when a provider-fallback was used.
      CoachDebriefSession d = debriefSessionRepository
          .findByIdAndEmployeeId(debriefId, employeeId).orElse(null);
      if (d != null) {
        if (resolvedNextStage != null && !reply.fallbackUsed()) {
          // Track reflection count: increment while staying in REFLECTION, reset on advancement.
          if (debriefRef.getCurrentStage() == CoachStage.REFLECTION) {
            if (resolvedNextStage == CoachStage.REFLECTION) {
              d.setReflectionCount(currentReflectionCount + 1);
            } else {
              d.setReflectionCount(0);
            }
          }
          d.setCurrentStage(resolvedNextStage);
        }
        d.setAskedQuestionsJson(appendAskedQuestion(d.getAskedQuestionsJson(), reply.spokenReply()));
        debriefSessionRepository.save(d);
      }

      return List.of(savedEmpTurn, savedCoachTurn);
    });
  }

  // ── Submit retry ───────────────────────────────────────────────────────────
  // Not @Transactional: scoring via Gemini HTTP runs before any DB write.

  public CoachRetryAttempt submitRetry(
      UUID debriefId, UUID employeeId,
      UUID originalRoleplayTurnId, String improvedResponse, String idempotencyKey) {

    CoachDebriefSession debrief = debriefSessionRepository.findByIdAndEmployeeId(debriefId, employeeId)
        .orElseThrow(() -> new AiException("Debrief not found or access denied", HttpStatus.NOT_FOUND));

    // Idempotency: one scored retry per original turn
    Optional<CoachRetryAttempt> existing = retryAttemptRepository
        .findByDebriefSessionIdAndOriginalRoleplayTurnId(debriefId, originalRoleplayTurnId);
    if (existing.isPresent()) return existing.get();

    RolePlaySession session = sessionRepository.findById(debrief.getRoleplaySessionId())
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    RolePlayEvaluation evaluation = evaluationRepository
        .findBySessionId(debrief.getRoleplaySessionId())
        .orElseThrow(() -> new AiException("Evaluation not found", HttpStatus.NOT_FOUND));
    List<RolePlayTurn> roleplayTurns = turnRepository
        .findBySessionIdOrderBySequenceNumber(debrief.getRoleplaySessionId());

    Project project = projectRepository.findById(session.getProjectId()).orElse(null);
    WeakTurn weakTurn = resolveSelectedWeakTurn(debrief, evaluation, roleplayTurns);

    RolePlayTurn originalTurn = roleplayTurns.stream()
        .filter(t -> t.getId().equals(originalRoleplayTurnId))
        .findFirst()
        .orElseThrow(() -> new AiException("Turn not found", HttpStatus.NOT_FOUND));

    // Gemini HTTP scoring call — no DB connection held
    RetryScore score = retryTurnScoringService.scoreRetry(session, project, weakTurn, improvedResponse);

    // Persist retry attempt + turns atomically
    final CoachDebriefSession debriefRef = debrief;
    final RolePlayTurn originalTurnRef = originalTurn;
    final WeakTurn weakTurnRef = weakTurn;
    return txWrite.execute(status -> {
      CoachRetryAttempt attempt = new CoachRetryAttempt();
      attempt.setTenantId(debriefRef.getTenantId());
      attempt.setDebriefSessionId(debriefId);
      attempt.setOriginalRoleplayTurnId(originalRoleplayTurnId);
      attempt.setOriginalResponse(originalTurnRef.getText());
      attempt.setImprovedResponse(improvedResponse);
      attempt.setOriginalScore(weakTurnRef.originalScore());
      attempt.setNewScore(score.newScore());
      attempt.setImprovement(score.improvement());
      attempt.setImprovedAreasJson(toJson(score.improvedAreas()));
      attempt.setRemainingIssuesJson(toJson(score.remainingIssues()));
      attempt.setCoachFeedback(score.coachFeedback());
      retryAttemptRepository.save(attempt);

      int nextSeq = debriefTurnRepository.countByDebriefSessionId(debriefId) + 1;

      CoachDebriefTurn empRetryTurn = new CoachDebriefTurn();
      empRetryTurn.setTenantId(debriefRef.getTenantId());
      empRetryTurn.setDebriefSessionId(debriefId);
      empRetryTurn.setSpeaker(CoachSpeaker.EMPLOYEE);
      empRetryTurn.setTurnType(CoachTurnType.EMPLOYEE_RETRY);
      empRetryTurn.setText(improvedResponse);
      empRetryTurn.setRelatedRoleplayTurnId(originalRoleplayTurnId);
      empRetryTurn.setSequenceNumber(nextSeq);
      empRetryTurn.setIdempotencyKey(idempotencyKey);
      debriefTurnRepository.save(empRetryTurn);

      CoachDebriefTurn feedbackTurn = new CoachDebriefTurn();
      feedbackTurn.setTenantId(debriefRef.getTenantId());
      feedbackTurn.setDebriefSessionId(debriefId);
      feedbackTurn.setSpeaker(CoachSpeaker.COACH);
      feedbackTurn.setTurnType(CoachTurnType.RETRY_FEEDBACK);
      feedbackTurn.setText(score.coachFeedback());
      feedbackTurn.setRelatedRoleplayTurnId(originalRoleplayTurnId);
      feedbackTurn.setSequenceNumber(nextSeq + 1);
      debriefTurnRepository.save(feedbackTurn);

      // Advance to RETRY_SCORING stage
      CoachDebriefSession d = debriefSessionRepository
          .findByIdAndEmployeeId(debriefId, employeeId).orElse(null);
      if (d != null) {
        d.setCurrentStage(CoachStage.RETRY_SCORING);
        debriefSessionRepository.save(d);
      }

      return attempt;
    });
  }

  // ── Complete debrief ───────────────────────────────────────────────────────

  @Transactional
  public CoachDebriefSession completeDebrief(UUID debriefId, UUID employeeId) {
    CoachDebriefSession debrief = debriefSessionRepository.findByIdAndEmployeeId(debriefId, employeeId)
        .orElseThrow(() -> new AiException("Debrief not found or access denied", HttpStatus.NOT_FOUND));

    if (debrief.getStatus() == CoachDebriefStatus.COMPLETED) return debrief;

    int nextSeq = debriefTurnRepository.countByDebriefSessionId(debriefId) + 1;

    CoachDebriefTurn closing = new CoachDebriefTurn();
    closing.setTenantId(debrief.getTenantId());
    closing.setDebriefSessionId(debriefId);
    closing.setSpeaker(CoachSpeaker.COACH);
    closing.setTurnType(CoachTurnType.COACH_CLOSING);
    closing.setText("Great work completing your coaching session. Keep applying these principles "
        + "in your next role-play. You've taken a positive step toward improving your sales skills.");
    closing.setSequenceNumber(nextSeq);
    debriefTurnRepository.save(closing);

    debrief.setCurrentStage(CoachStage.COMPLETED);
    debrief.setStatus(CoachDebriefStatus.COMPLETED);
    debrief.setCompletedAt(Instant.now());
    return debriefSessionRepository.save(debrief);
  }

  // ── AI coach LLM call ──────────────────────────────────────────────────────

  // Overload for opening turn (no classification, understanding, or count).
  private CoachReply generateCoachReply(
      RolePlaySession session, RolePlayEvaluation evaluation, List<RolePlayTurn> roleplayTurns,
      WeakTurn selectedWeak, List<CoachDebriefTurn> history,
      String employeeMessage, boolean isOpening, CoachStage currentStage, List<String> askedQuestions) {
    return generateCoachReply(session, evaluation, roleplayTurns, selectedWeak, history,
        employeeMessage, isOpening, currentStage, askedQuestions,
        new Classification(Intent.EMPLOYEE_REFLECTION, null),
        Understanding.DOES_NOT_UNDERSTAND, 0);
  }

  private CoachReply generateCoachReply(
      RolePlaySession session,
      RolePlayEvaluation evaluation,
      List<RolePlayTurn> roleplayTurns,
      WeakTurn selectedWeak,
      List<CoachDebriefTurn> history,
      String employeeMessage,
      boolean isOpening,
      CoachStage currentStage,
      List<String> askedQuestions,
      Classification classification,
      Understanding understanding,
      int reflectionCount) {

    List<RolePlayCategoryScore> catScores = categoryScoreRepository
        .findByEvaluationIdOrderByCategory(evaluation.getId());

    // Load the specific category score when the employee asked about one.
    RolePlayCategoryScore requestedCategoryScore = null;
    if (!isOpening && classification != null && classification.requestedCategory() != null) {
      String catName = classification.requestedCategory();
      requestedCategoryScore = catScores.stream()
          .filter(cs -> cs.getCategory().name().equals(catName))
          .findFirst()
          .orElse(null);
    }

    RolePlayScenario scenario = scenarioRepository.findById(session.getScenarioId()).orElse(null);
    RolePlayPersona persona = personaRepository.findById(session.getPersonaId()).orElse(null);
    Project project = projectRepository.findById(session.getProjectId()).orElse(null);

    String systemPrompt = promptBuilder.buildSystemPrompt(session.getLanguageCode());
    String userContent = promptBuilder.buildUserContent(session, project, scenario, persona,
        evaluation, catScores, roleplayTurns, selectedWeak, history, employeeMessage, isOpening,
        currentStage, askedQuestions, classification, requestedCategoryScore,
        reflectionCount, understanding);

    CoachReply reply = callOpenAiCoach(systemPrompt, userContent);
    if (reply != null) return reply;

    // ── Informative fallback (used only when Gemini is unavailable) ──────────
    // The fallback is context-aware: it uses the stored evaluation data so the
    // employee receives useful information even without the LLM.
    // The fallbackUsed=true flag prevents the stage from advancing.
    if (isOpening) {
      String weakCategory = selectedWeak != null
          ? CoachPromptBuilder.friendlyCategoryName(selectedWeak.category()) : "your session";
      return new CoachReply(
          "Welcome to your AI Coach Debrief. Your overall score was "
              + evaluation.getOverallScore() + "/100 (" + evaluation.getPerformanceBand() + "). "
              + "Let's focus on " + weakCategory + ". "
              + "What were you thinking when you gave that response?",
          "OPENING", CoachStage.EVIDENCE_REVIEW, null, null, null, false, false, false, false);
    }

    // Category score question: return deterministic score data rather than a
    // generic phrase that ignores the employee's question entirely.
    if (!isOpening && classification != null
        && classification.intent() == Intent.ASK_CATEGORY_SCORE
        && requestedCategoryScore != null) {
      String friendly = CoachPromptBuilder.friendlyCategoryName(requestedCategoryScore.getCategory());
      int score = requestedCategoryScore.getScore();
      int max = requestedCategoryScore.getMaximumScore() != null ? requestedCategoryScore.getMaximumScore() : 100;
      String feedback = requestedCategoryScore.getFeedback() != null
          ? " " + requestedCategoryScore.getFeedback() : "";
      return new CoachReply(
          "Your " + friendly + " score was " + score + " out of " + max + "." + feedback
              + " The coach analysis service is currently unavailable — please retry in a moment.",
          "SCORE_EXPLANATION", currentStage, null, null, null, false, false, false, true);
    }

    // Generic fallback — only reached when the LLM is unavailable and no category was detected.
    return new CoachReply(
        "The coach could not analyse your response right now. "
            + "Your message was saved. Please retry the analysis.",
        "REFLECTION_QUESTION", currentStage, null, null, null, false, false, false, true);
  }

  private CoachReply callOpenAiCoach(String systemPrompt, String userContent) {
    if (openAiApiKey == null || openAiApiKey.isBlank()) return null;
    try {
      Map<String, Object> body = Map.of(
          "model", coachModel,
          "temperature", 0.4,
          "max_tokens", 1500,
          "response_format", Map.of("type", "json_object"),
          "messages", List.of(
              Map.of("role", "system", "content", systemPrompt),
              Map.of("role", "user", "content", userContent)));

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create("https://api.openai.com/v1/chat/completions"))
          .header("Content-Type", "application/json")
          .header("Authorization", "Bearer " + openAiApiKey)
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(60))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (response.statusCode() != 200) {
        log.error("[COACH-LLM] OpenAI HTTP {}: {}", response.statusCode(),
            response.body().length() > 200 ? response.body().substring(0, 200) : response.body());
        return null;
      }

      var root = objectMapper.readTree(response.body());
      String text = root.path("choices").get(0).path("message").path("content").asText();
      if (text == null || text.isBlank()) return null;

      text = text.trim();
      if (text.startsWith("```json")) text = text.substring(7);
      if (text.startsWith("```")) text = text.substring(3);
      if (text.endsWith("```")) text = text.substring(0, text.length() - 3);
      text = text.trim();

      var node = objectMapper.readTree(text);

      CoachStage nextStage = null;
      String nextStageRaw = node.path("nextStage").asText(null);
      if (nextStageRaw != null && !nextStageRaw.isBlank()) {
        try { nextStage = CoachStage.valueOf(nextStageRaw.toUpperCase()); }
        catch (IllegalArgumentException e) {
          log.warn("[COACH-LLM] Unknown nextStage '{}' in LLM response", nextStageRaw);
        }
      }

      return new CoachReply(
          node.path("spokenReply").asText("Let's continue your coaching session."),
          node.path("coachIntent").asText("REFLECTION_QUESTION"),
          nextStage,
          node.path("employeeUnderstanding").asText(null),
          node.path("primaryIssue").asText(null),
          node.path("relatedRoleplayTurnId").asText(null),
          node.path("shouldRequestRetry").asBoolean(false),
          node.path("shouldShowExample").asBoolean(false),
          node.path("shouldEndDebrief").asBoolean(false),
          false);

    } catch (Exception ex) {
      log.error("[COACH-LLM] Error calling OpenAI: {}", ex.getMessage(), ex);
      return null;
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private DebriefState buildDebriefState(CoachDebriefSession debrief, RolePlaySession session) {
    List<CoachDebriefTurn> turns = debriefTurnRepository
        .findByDebriefSessionIdOrderBySequenceNumber(debrief.getId());

    RolePlayEvaluation evaluation = evaluationRepository
        .findBySessionId(session.getId()).orElse(null);

    List<WeakTurn> weakTurns = List.of();
    WeakTurn selectedWeak = null;
    if (evaluation != null) {
      List<RolePlayTurn> roleplayTurns = turnRepository
          .findBySessionIdOrderBySequenceNumber(session.getId());
      weakTurns = weakTurnDetectionService.detectWeakTurns(evaluation, roleplayTurns);
      if (debrief.getSelectedWeakTurnId() != null) {
        final UUID selectedId = debrief.getSelectedWeakTurnId();
        selectedWeak = weakTurns.stream()
            .filter(w -> selectedId.equals(w.turnId())).findFirst()
            .orElse(weakTurns.isEmpty() ? null : weakTurns.get(0));
      } else if (!weakTurns.isEmpty()) {
        selectedWeak = weakTurns.get(0);
      }
    }

    Optional<CoachRetryAttempt> latestRetry = retryAttemptRepository
        .findByDebriefSessionId(debrief.getId()).stream().findFirst();

    return new DebriefState(debrief, turns, weakTurns, selectedWeak, latestRetry);
  }

  private WeakTurn resolveSelectedWeakTurn(
      CoachDebriefSession debrief, RolePlayEvaluation evaluation, List<RolePlayTurn> turns) {
    List<WeakTurn> weakTurns = weakTurnDetectionService.detectWeakTurns(evaluation, turns);
    if (weakTurns.isEmpty()) return null;
    if (debrief.getSelectedWeakTurnId() == null) return weakTurns.get(0);
    final UUID selectedId = debrief.getSelectedWeakTurnId();
    return weakTurns.stream()
        .filter(w -> selectedId.equals(w.turnId()))
        .findFirst()
        .orElse(weakTurns.get(0));
  }

  private CoachTurnType mapIntentToTurnType(String intent) {
    if (intent == null) return CoachTurnType.COACH_QUESTION;
    return switch (intent) {
      case "OPENING" -> CoachTurnType.COACH_OPENING;
      case "SCORE_EXPLANATION" -> CoachTurnType.COACH_EXPLANATION;
      case "MISTAKE_EXPLANATION" -> CoachTurnType.COACH_EXPLANATION;
      case "RETRY_PROMPT" -> CoachTurnType.RETRY_PROMPT;
      case "RETRY_FEEDBACK" -> CoachTurnType.RETRY_FEEDBACK;
      case "IMPROVEMENT_SUMMARY" -> CoachTurnType.IMPROVEMENT_SUMMARY;
      case "CLOSING" -> CoachTurnType.COACH_CLOSING;
      default -> CoachTurnType.COACH_QUESTION;
    };
  }

  /**
   * Appends the coach's latest reply to the asked-questions JSON array.
   * Extracts the question part (last sentence ending in '?') when present,
   * so the duplicate-detection list contains specific questions rather than
   * full multi-sentence replies. Keeps at most the 12 most recent entries.
   */
  private String appendAskedQuestion(String existingJson, String coachText) {
    List<String> questions = new ArrayList<>(parseAskedQuestions(existingJson));
    if (coachText != null && !coachText.isBlank()) {
      String entry = extractQuestion(coachText);
      if (entry.length() > 200) entry = entry.substring(0, 200) + "…";
      questions.add(entry);
      if (questions.size() > 12) {
        questions = questions.subList(questions.size() - 12, questions.size());
      }
    }
    return toJson(questions);
  }

  /**
   * Returns the last sentence ending in '?' from the text, or the first 200 chars
   * of the full text if no question sentence is found.
   */
  private static String extractQuestion(String text) {
    // Split on sentence boundaries
    String[] sentences = text.split("(?<=[.?!])\\s+");
    for (int i = sentences.length - 1; i >= 0; i--) {
      String s = sentences[i].trim();
      if (s.endsWith("?")) {
        return s.length() > 200 ? s.substring(0, 200) + "…" : s;
      }
    }
    // No question found — store beginning of full text
    return text.length() > 200 ? text.substring(0, 200) + "…" : text;
  }

  private List<String> parseAskedQuestions(String json) {
    if (json == null || json.isBlank()) return List.of();
    try {
      var node = objectMapper.readTree(json);
      List<String> result = new ArrayList<>();
      if (node.isArray()) {
        for (var item : node) result.add(item.asText());
      }
      return result;
    } catch (Exception e) {
      return List.of();
    }
  }

  private String toJson(Object obj) {
    if (obj == null) return null;
    try { return objectMapper.writeValueAsString(obj); } catch (Exception e) { return null; }
  }

  /**
   * Returns true only when it is valid for the debrief to advance to COMPLETED:
   * the backend stage must be NEXT_ACTION (the final substantive stage), and the
   * history must contain at least one employee reflection turn (proof that the
   * employee actually participated rather than the LLM jumping straight to the end).
   */
  private boolean canCompleteGate(CoachStage currentStage, List<CoachDebriefTurn> history) {
    if (currentStage != CoachStage.NEXT_ACTION) return false;
    return history.stream().anyMatch(t -> t.getTurnType() == CoachTurnType.EMPLOYEE_REFLECTION);
  }

  /**
   * Stores a Sarvam voice profile on the debrief so every AI Coach turn is spoken
   * with a consistent, server-controlled voice — regardless of what TTS the original
   * role-play session used.
   *
   * <p>Priority:
   * <ol>
   *   <li>Session already has a persisted Sarvam profile → copy it exactly.</li>
   *   <li>Otherwise → compute from session language + avatar gender, marking it SARVAM_DEFAULT.</li>
   * </ol>
   *
   * <p>The {@link CoachDebriefTtsService} validates that the Sarvam API key is configured
   * at synthesis time, so it is safe to persist "sarvam" here even when the key is absent
   * in the current environment.
   */
  private void copyVoiceProfile(RolePlaySession session, CoachDebriefSession debrief) {
    if (session.getTtsProvider() != null && session.getTtsSpeaker() != null
        && "sarvam".equalsIgnoreCase(session.getTtsProvider())) {
      // Session has a persisted Sarvam profile — copy it exactly (same speaker, pace, codec).
      debrief.setCoachVoiceProvider(session.getTtsProvider());
      debrief.setCoachVoiceModel(session.getTtsModel());
      debrief.setCoachVoiceSpeaker(session.getTtsSpeaker());
      debrief.setCoachVoiceLanguage(session.getTtsLanguage());
      debrief.setCoachVoicePace(session.getTtsPace());
      debrief.setCoachVoiceAudioCodec(session.getTtsAudioCodec());
      debrief.setVoiceProfileSource("SESSION");
      log.info("[COACH-DEBRIEF] copied sarvam voice profile from session={} speaker={} lang={}",
          session.getId(), session.getTtsSpeaker(), session.getTtsLanguage());
    } else {
      // Session used browser/OpenAI/Gemini TTS, or has no stored profile yet.
      // Always resolve a Sarvam speaker for the coach debrief from the session language + gender.
      String normalizedLang = sarvamVoiceResolver.normalize(session.getLanguageCode());
      String speaker = sarvamVoiceResolver.resolve(session.getLanguageCode(), session.getAvatarGender());
      double pace = sarvamVoicePaceResolver.resolve(speaker);
      debrief.setCoachVoiceProvider("sarvam");
      debrief.setCoachVoiceModel(sarvamModel);
      debrief.setCoachVoiceSpeaker(speaker);
      debrief.setCoachVoiceLanguage(normalizedLang);
      debrief.setCoachVoicePace(pace);
      debrief.setCoachVoiceAudioCodec(sarvamOutputCodec);
      debrief.setVoiceProfileSource("SARVAM_DEFAULT");
      log.info("[COACH-DEBRIEF] resolved sarvam voice profile session={} speaker={} lang={}",
          session.getId(), speaker, normalizedLang);
    }
  }
}
