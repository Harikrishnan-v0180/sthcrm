package in.thebotcompany.sthcrm.ai.roleplay.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.kb.repo.KbChunkRepository;
import in.thebotcompany.sthcrm.ai.kb.service.EmbeddingProviderClient;
import in.thebotcompany.sthcrm.ai.roleplay.dto.RolePlayEvaluationJob;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SubmitTurnRequest;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnPairResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.sthcrm.ai.roleplay.entity.Speaker;
import in.thebotcompany.sthcrm.ai.roleplay.provider.CustomerReply;
import in.thebotcompany.sthcrm.ai.roleplay.provider.RolePlayLlmProvider;
import in.thebotcompany.sthcrm.ai.roleplay.provider.RolePlayPrompt;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayConversationStateService.ConversationState;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class RolePlayConversationOrchestrator {

  private static final Logger log = LoggerFactory.getLogger(RolePlayConversationOrchestrator.class);

  /** Include up to 20 turns of history in each LLM prompt (10 exchange pairs). */
  private static final int MAX_CONTEXT_TURNS = 20;

  private static final int RAG_TOP_K = 5;

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayTurnRepository turnRepository;
  private final RolePlayLlmProvider llmProvider;
  private final ProjectRepository projectRepository;
  private final KbChunkRepository kbChunkRepository;
  private final EmbeddingProviderClient embeddingProvider;
  private final RolePlaySessionService sessionService;
  private final RolePlayEvaluationPublisher evaluationPublisher;
  private final RolePlayConversationStateService stateService;
  private final ObjectMapper objectMapper;

  public RolePlayConversationOrchestrator(
      RolePlaySessionRepository sessionRepository,
      RolePlayTurnRepository turnRepository,
      RolePlayLlmProvider llmProvider,
      ProjectRepository projectRepository,
      KbChunkRepository kbChunkRepository,
      EmbeddingProviderClient embeddingProvider,
      RolePlaySessionService sessionService,
      RolePlayEvaluationPublisher evaluationPublisher,
      RolePlayConversationStateService stateService,
      ObjectMapper objectMapper) {
    this.sessionRepository = sessionRepository;
    this.turnRepository = turnRepository;
    this.llmProvider = llmProvider;
    this.projectRepository = projectRepository;
    this.kbChunkRepository = kbChunkRepository;
    this.embeddingProvider = embeddingProvider;
    this.sessionService = sessionService;
    this.evaluationPublisher = evaluationPublisher;
    this.stateService = stateService;
    this.objectMapper = objectMapper;
  }

  // ── Opening turn ──────────────────────────────────────────────────────────────

  /** Generate the AI-starts opening customer turn. Idempotent — returns the existing turn if it was already generated. */
  @Transactional
  public TurnResponse generateOpeningTurn(UUID sessionId) {
    RolePlaySession session = requireSession(sessionId);

    List<RolePlayTurn> existing = turnRepository.findBySessionIdOrderBySequenceNumber(sessionId);
    if (!existing.isEmpty()) {
      return TurnResponse.fromEntity(existing.get(0));
    }

    ConversationState state = stateService.loadState(session);
    RolePlayPrompt prompt = buildPrompt(session, null, List.of(), true, state);
    CustomerReply reply = llmProvider.generateEvaluationOpening(prompt);

    RolePlayTurn turn = persistTurn(session, Speaker.CUSTOMER, reply.spokenReply(),
        null, 1, reply.customerEmotion(), reply.intentLevel(), reply.objectionType());

    // Track the opening topic in state so it counts as already asked
    stateService.updateState(state, reply, null);
    stateService.saveState(session, state);

    session.setStatus(RolePlayStatus.READY);
    if (session.getStartedAt() == null) session.setStartedAt(Instant.now());
    sessionRepository.save(session);

    log.info("Generated opening turn for session {}", sessionId);
    return TurnResponse.fromEntity(turn);
  }

  // ── Employee turn ─────────────────────────────────────────────────────────────

  /**
   * Core turn flow per spec §15:
   * receive transcript → idempotency check → persist employee turn → load history + state
   * → pre-extract answered topics (Java-side, no LLM) → build prompt with project knowledge +
   * conversation state → generate contextual reply → validate repetition
   * → update + persist state → persist customer turn → return pair.
   */
  @Transactional
  public TurnPairResponse handleEmployeeTurn(
      UUID sessionId, UUID employeeId, SubmitTurnRequest req) {
    RolePlaySession session = sessionRepository
        .findByIdAndEmployeeIdAndDeletedAtIsNull(sessionId, employeeId)
        .orElseThrow(() -> new AiException("Session not found or access denied", HttpStatus.NOT_FOUND));

    if (session.getStatus() == RolePlayStatus.COMPLETED
        || session.getStatus() == RolePlayStatus.FAILED) {
      throw new AiException("Session is already closed", HttpStatus.CONFLICT);
    }

    // Idempotency: return cached result for duplicate submissions
    Optional<RolePlayTurn> existing =
        turnRepository.findBySessionIdAndIdempotencyKey(sessionId, req.idempotencyKey());
    if (existing.isPresent()) {
      log.info("Duplicate idempotency key {} — returning cached turns", req.idempotencyKey());
      RolePlayTurn employeeTurn = existing.get();
      List<RolePlayTurn> allTurns = turnRepository.findBySessionIdOrderBySequenceNumber(sessionId);
      RolePlayTurn customerTurn = allTurns.stream()
          .filter(t -> t.getSequenceNumber() == employeeTurn.getSequenceNumber() + 1
              && t.getSpeaker() == Speaker.CUSTOMER)
          .findFirst().orElse(null);
      return new TurnPairResponse(
          TurnResponse.fromEntity(employeeTurn),
          customerTurn != null ? TurnResponse.fromEntity(customerTurn) : null);
    }

    // Load ordered history (ascending — oldest first) and conversation state
    List<RolePlayTurn> history = turnRepository.findBySessionIdOrderBySequenceNumber(sessionId);
    int nextSeq = history.isEmpty() ? 1 : history.get(history.size() - 1).getSequenceNumber() + 1;
    ConversationState state = stateService.loadState(session);

    // Persist employee turn FIRST (required before LLM call so history is complete)
    RolePlayTurn employeeTurn = persistTurn(session, Speaker.EMPLOYEE, req.text(),
        req.idempotencyKey(), nextSeq, null, null, null);

    // ── PRE-EXTRACTION (spec §4) ─────────────────────────────────────────────
    // Run Java-side keyword extraction on the employee's text BEFORE building the
    // LLM prompt. This ensures answeredTopics is accurate even when the LLM fails
    // to tag a topic in its structured response — preventing stale state from
    // causing repeated questions on the next turn.
    stateService.preExtractFromEmployeeText(state, req.text());

    // Build prompt: conversation history + project RAG + structured state
    // History does NOT include the just-persisted employee turn yet (it was saved
    // in the same transaction; the prompt receives it explicitly via employeeText).
    RolePlayPrompt prompt = buildPrompt(session, req.text(), history, false, state);

    session.setStatus(RolePlayStatus.PROCESSING);
    sessionRepository.save(session);

    // Generate contextual follow-up from LLM
    CustomerReply reply = llmProvider.generateReply(prompt);

    // Update state from structured reply (merge any additional answered/asked topics,
    // record question fingerprint)
    stateService.updateState(state, reply, req.text());
    stateService.saveState(session, state);

    // Persist customer turn
    RolePlayTurn customerTurn = persistTurn(session, Speaker.CUSTOMER, reply.spokenReply(),
        null, nextSeq + 1, reply.customerEmotion(), reply.intentLevel(), reply.objectionType());

    session.setStatus(RolePlayStatus.AI_SPEAKING);
    sessionRepository.save(session);

    log.info("Processed turn pair for session {} (employee seq={}, customer seq={})",
        sessionId, nextSeq, nextSeq + 1);

    return new TurnPairResponse(
        TurnResponse.fromEntity(employeeTurn),
        TurnResponse.fromEntity(customerTurn));
  }

  // ── Complete & evaluate ────────────────────────────────────────────────────────

  @Transactional
  public void completeAndEvaluate(UUID sessionId, UUID employeeId) {
    RolePlaySession session = sessionRepository
        .findByIdAndEmployeeIdAndDeletedAtIsNull(sessionId, employeeId)
        .orElseThrow(() -> new AiException("Session not found or access denied", HttpStatus.NOT_FOUND));

    if (session.getStatus() == RolePlayStatus.COMPLETED) {
      log.info("[ROLEPLAY-EVAL] sessionId={} already COMPLETED, skipping", sessionId);
      return;
    }

    session.setStatus(RolePlayStatus.COMPLETED);
    session.setCompletedAt(Instant.now());
    session.setEvaluationStatus(EvaluationStatus.QUEUED);
    sessionRepository.save(session);
    log.info("[ROLEPLAY-EVAL] sessionId={} stage=QUEUED", sessionId);

    RolePlayEvaluationJob job = new RolePlayEvaluationJob(
        UUID.randomUUID(),
        session.getId(),
        session.getTenantId(),
        session.getEmployeeId(),
        RolePlayEvaluationService.PROMPT_VERSION,
        Instant.now());

    // Publish AFTER the transaction commits so the consumer cannot read uncommitted session data.
    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
      @Override
      public void afterCommit() {
        log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=PUBLISHING", job.sessionId(), job.eventId());
        evaluationPublisher.publish(job);
      }
    });
  }

  // ── Prompt building ───────────────────────────────────────────────────────────

  private RolePlayPrompt buildPrompt(
      RolePlaySession session,
      String employeeText,
      List<RolePlayTurn> history,
      boolean isOpeningTurn,
      ConversationState state) {

    Project project = projectRepository
        .findByIdAndTenantId(session.getProjectId(), session.getTenantId())
        .orElseThrow(() -> new AiException("Project not found", HttpStatus.NOT_FOUND));

    String knowledge = buildProjectKnowledge(project, employeeText, session);
    RolePlayScenario scenario = sessionService.requireScenario(session.getScenarioId());
    var persona = sessionService.requirePersona(session.getPersonaId());

    // Parse scenario configuration JSON
    ScenarioConfig cfg = parseScenarioConfig(scenario.getConfigJson());

    // Current emotion/intent from last customer turn
    CustomerEmotion currentEmotion = CustomerEmotion.NEUTRAL;
    IntentLevel currentIntent = IntentLevel.MEDIUM;
    ObjectionType currentObjection = ObjectionType.NONE;
    for (int i = history.size() - 1; i >= 0; i--) {
      RolePlayTurn t = history.get(i);
      if (t.getSpeaker() == Speaker.CUSTOMER) {
        if (t.getCustomerEmotion() != null) currentEmotion = t.getCustomerEmotion();
        if (t.getIntentLevel() != null) currentIntent = t.getIntentLevel();
        if (t.getObjectionType() != null) currentObjection = t.getObjectionType();
        break;
      }
    }

    // Build context window: use full history if short, otherwise last MAX_CONTEXT_TURNS
    int start = Math.max(0, history.size() - MAX_CONTEXT_TURNS);
    List<RolePlayPrompt.ConversationTurn> contextTurns = history.subList(start, history.size())
        .stream()
        .map(t -> new RolePlayPrompt.ConversationTurn(
            t.getSpeaker() == Speaker.EMPLOYEE ? "Salesperson" : "Customer", t.getText()))
        .toList();

    List<String> answeredTopics = state.getAnsweredTopics() != null ? state.getAnsweredTopics() : List.of();
    List<String> askedTopics = state.getAskedTopics() != null ? state.getAskedTopics() : List.of();
    Map<String, String> requirements = state.getRequirements() != null ? state.getRequirements() : Map.of();
    List<String> fingerprints = state.getRecentQuestionFingerprints() != null
        ? state.getRecentQuestionFingerprints() : List.of();

    // Use scenario config objective if available, otherwise fall back to description
    String objective = (cfg.objective() != null && !cfg.objective().isBlank())
        ? cfg.objective()
        : (scenario.getDescription() != null ? scenario.getDescription() : "");

    return new RolePlayPrompt(
        project.getName(),
        knowledge,
        scenario.getName(),
        objective,
        persona.getName(),
        persona.getDescription() != null ? persona.getDescription() : "",
        persona.getTraits() != null ? persona.getTraits() : "",
        session.getDifficulty(),
        session.getLanguageCode(),
        employeeText != null ? employeeText : "",
        currentEmotion,
        currentIntent,
        currentObjection,
        contextTurns,
        isOpeningTurn,
        answeredTopics,
        askedTopics,
        requirements,
        cfg.primaryTopics(),
        cfg.secondaryTopics(),
        objective,
        cfg.fallbackQuestions(),
        fingerprints);
  }

  // ── Scenario config ───────────────────────────────────────────────────────────

  @JsonIgnoreProperties(ignoreUnknown = true)
  record ScenarioConfig(
      String objective,
      List<String> primaryTopics,
      List<String> secondaryTopics,
      String activeObjection,
      List<String> successConditions,
      Map<String, String> fallbackQuestions
  ) {
    ScenarioConfig {
      if (primaryTopics == null) primaryTopics = List.of();
      if (secondaryTopics == null) secondaryTopics = List.of();
      if (fallbackQuestions == null) fallbackQuestions = Map.of();
      if (successConditions == null) successConditions = List.of();
    }
  }

  private ScenarioConfig parseScenarioConfig(String configJson) {
    if (configJson == null || configJson.isBlank()) {
      return new ScenarioConfig(null, List.of(), List.of(), null, List.of(), Map.of());
    }
    try {
      return objectMapper.readValue(configJson, ScenarioConfig.class);
    } catch (Exception ex) {
      log.warn("Failed to parse scenario config JSON: {}", ex.getMessage());
      return new ScenarioConfig(null, List.of(), List.of(), null, List.of(), Map.of());
    }
  }

  // ── Turn persistence ──────────────────────────────────────────────────────────

  private RolePlayTurn persistTurn(
      RolePlaySession session,
      Speaker speaker,
      String text,
      String idempotencyKey,
      int seqNum,
      CustomerEmotion emotion,
      IntentLevel intent,
      ObjectionType objection) {

    RolePlayTurn turn = new RolePlayTurn();
    turn.setTenantId(session.getTenantId());
    turn.setSessionId(session.getId());
    turn.setSequenceNumber(seqNum);
    turn.setSpeaker(speaker);
    turn.setText(text);
    turn.setLanguageCode(session.getLanguageCode());
    turn.setIdempotencyKey(idempotencyKey);
    turn.setCustomerEmotion(emotion);
    turn.setIntentLevel(intent);
    turn.setObjectionType(objection);
    return turnRepository.save(turn);
  }

  // ── Project knowledge ─────────────────────────────────────────────────────────

  private String buildProjectKnowledge(Project project, String query, RolePlaySession session) {
    StringBuilder kb = new StringBuilder();

    if (project.getSalesKnowledge() != null && !project.getSalesKnowledge().isBlank()) {
      kb.append(project.getSalesKnowledge()).append("\n\n");
    } else {
      kb.append("Project: ").append(project.getName()).append("\n");
      if (project.getCity() != null)
        kb.append("Location: ").append(project.getCity()).append(", ").append(project.getState()).append("\n");
      if (project.getReraNumber() != null)
        kb.append("RERA: ").append(project.getReraNumber()).append("\n");
      if (project.getPossessionDate() != null)
        kb.append("Possession: ").append(project.getPossessionDate()).append("\n");
      kb.append("\n");
    }

    if (query != null && !query.isBlank()) {
      try {
        float[] embedding = embeddingProvider.embed(query);
        String embeddingStr = formatEmbedding(embedding);
        List<Object[]> chunks = kbChunkRepository.findSimilarChunks(
            session.getTenantId(), session.getProjectId(), embeddingStr, RAG_TOP_K);
        for (Object[] row : chunks) {
          String chunkText = (String) row[5];
          if (chunkText != null && !chunkText.isBlank()) {
            kb.append(chunkText).append("\n\n");
          }
        }
      } catch (Exception ex) {
        log.debug("RAG retrieval skipped (embeddings may not be configured): {}", ex.getMessage());
      }
    }

    return kb.toString();
  }

  private String formatEmbedding(float[] embedding) {
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < embedding.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(embedding[i]);
    }
    sb.append("]");
    return sb.toString();
  }

  private RolePlaySession requireSession(UUID sessionId) {
    return sessionRepository.findById(sessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
  }
}
