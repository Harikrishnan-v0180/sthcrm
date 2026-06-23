package in.thebotcompany.sthcrm.ai.roleplay.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.dto.CategoryScoreResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.ComplianceWarningResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.EvaluationEvidenceItem;
import in.thebotcompany.sthcrm.ai.roleplay.dto.EvaluationResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.RecommendedResponseItem;
import in.thebotcompany.sthcrm.ai.roleplay.dto.RolePlayEvaluationJob;
import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.sthcrm.ai.roleplay.entity.PerformanceBand;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayCategoryScore;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayComplianceWarning;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvidence;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayRecommendedResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.sthcrm.ai.roleplay.entity.Speaker;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayComplianceWarningRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayEvidenceRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayRecommendedResponseRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RolePlayEvaluationService {

  private static final Logger log = LoggerFactory.getLogger(RolePlayEvaluationService.class);
  static final String PROMPT_VERSION = "roleplay-evaluation-v2";

  // Rubric max scores — backend owns these, Gemini cannot change them.
  static final Map<EvaluationCategory, Integer> RUBRIC_MAX = new LinkedHashMap<>();
  static {
    RUBRIC_MAX.put(EvaluationCategory.OPENING_AND_PROFESSIONALISM, 10);
    RUBRIC_MAX.put(EvaluationCategory.LEAD_QUALIFICATION, 15);
    RUBRIC_MAX.put(EvaluationCategory.ACTIVE_LISTENING, 10);
    RUBRIC_MAX.put(EvaluationCategory.PROJECT_KNOWLEDGE, 15);
    RUBRIC_MAX.put(EvaluationCategory.OBJECTION_HANDLING, 20);
    RUBRIC_MAX.put(EvaluationCategory.COMMUNICATION_CLARITY, 10);
    RUBRIC_MAX.put(EvaluationCategory.COMPLIANCE_AND_ACCURACY, 10);
    RUBRIC_MAX.put(EvaluationCategory.CLOSING_AND_NEXT_ACTION, 10);
  }

  // Compliance caps per spec §10
  private static final int SINGLE_CRITICAL_CAP = 59;
  private static final int MULTI_CRITICAL_CAP = 39;

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayTurnRepository turnRepository;
  private final RolePlayEvaluationRepository evaluationRepository;
  private final RolePlayCategoryScoreRepository categoryScoreRepository;
  private final RolePlayEvidenceRepository evidenceRepository;
  private final RolePlayComplianceWarningRepository complianceWarningRepository;
  private final RolePlayRecommendedResponseRepository recommendedResponseRepository;
  private final RolePlayScenarioRepository scenarioRepository;
  private final RolePlayPersonaRepository personaRepository;
  private final ProjectRepository projectRepository;
  private final RolePlayEvaluationPublisher evaluationPublisher;
  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;

  @Value("${app.ai.evaluation.provider:anthropic}")
  private String evaluationProvider;

  @Value("${app.ai.llm.anthropic.api-key:}")
  private String anthropicApiKey;

  @Value("${app.ai.llm.anthropic.model:claude-sonnet-4-6}")
  private String anthropicModel;

  @Value("${app.ai.ollama.base-url:http://localhost:11434}")
  private String ollamaBaseUrl;

  @Value("${app.ai.ollama.model:llama3.2}")
  private String ollamaModel;

  @Value("${app.ai.gemini.api-key:}")
  private String geminiApiKey;

  @Value("${app.ai.gemini.model:gemini-2.0-flash}")
  private String geminiEvalModel;

  @Value("${app.ai.openai.api-key:}")
  private String openAiApiKey;

  @Value("${app.ai.openai.evaluation.model:gpt-4.1-mini-2025-04-14}")
  private String openAiEvalModel;

  @Value("${app.ai.roleplay.evaluation-temperature:0.1}")
  private double evaluationTemperature;

  public RolePlayEvaluationService(
      RolePlaySessionRepository sessionRepository,
      RolePlayTurnRepository turnRepository,
      RolePlayEvaluationRepository evaluationRepository,
      RolePlayCategoryScoreRepository categoryScoreRepository,
      RolePlayEvidenceRepository evidenceRepository,
      RolePlayComplianceWarningRepository complianceWarningRepository,
      RolePlayRecommendedResponseRepository recommendedResponseRepository,
      RolePlayScenarioRepository scenarioRepository,
      RolePlayPersonaRepository personaRepository,
      ProjectRepository projectRepository,
      RolePlayEvaluationPublisher evaluationPublisher,
      ObjectMapper objectMapper) {
    this.sessionRepository = sessionRepository;
    this.turnRepository = turnRepository;
    this.evaluationRepository = evaluationRepository;
    this.categoryScoreRepository = categoryScoreRepository;
    this.evidenceRepository = evidenceRepository;
    this.complianceWarningRepository = complianceWarningRepository;
    this.recommendedResponseRepository = recommendedResponseRepository;
    this.scenarioRepository = scenarioRepository;
    this.personaRepository = personaRepository;
    this.projectRepository = projectRepository;
    this.evaluationPublisher = evaluationPublisher;
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(30)).build();
  }

  // ── Public API ───────────────────────────────────────────────────────────────

  @Transactional
  public void evaluate(UUID sessionId, UUID tenantId) {
    log.info("[ROLEPLAY-EVAL] sessionId={} stage=LOAD", sessionId);

    // Idempotency: skip if already has a completed evaluation
    Optional<RolePlayEvaluation> existing = evaluationRepository.findBySessionId(sessionId);
    if (existing.isPresent() && existing.get().getOverallScore() != null) {
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=SKIP reason=already_completed", sessionId);
      return;
    }
    // Delete stale failed evaluation if retrying
    existing.ifPresent(evaluationRepository::delete);

    RolePlaySession session = sessionRepository.findById(sessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));

    session.setEvaluationStatus(EvaluationStatus.IN_PROGRESS);
    sessionRepository.save(session);
    log.info("[ROLEPLAY-EVAL] sessionId={} stage=IN_PROGRESS", sessionId);

    try {
      List<RolePlayTurn> turns = turnRepository.findBySessionIdOrderBySequenceNumber(sessionId);
      EligibilityResult elig = checkEligibility(turns, session, sessionId);

      // Race-condition guard: if we see ≥ 1 employee turn but fewer than 2, and the session
      // completed within the last 15 seconds, the last turn pair may still be mid-commit
      // inside handleEmployeeTurn's @Transactional LLM call.  Wait up to 5 s and reload.
      // Postgres READ_COMMITTED means a fresh query inside this transaction sees newly
      // committed rows, so this retry is safe.
      if (!elig.sufficient() && elig.employeeTurns() >= 1 && elig.employeeTurns() < 2) {
        long secondsSinceComplete = session.getCompletedAt() != null
            ? Duration.between(session.getCompletedAt(), Instant.now()).toSeconds()
            : Long.MAX_VALUE;
        if (secondsSinceComplete < 15) {
          log.info("[ROLEPLAY-EVAL] sessionId={} borderline (emp={} cust={}) — waiting 5s for in-flight turn",
              sessionId, elig.employeeTurns(), elig.customerTurns());
          try { Thread.sleep(5_000); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
          turns = turnRepository.findBySessionIdOrderBySequenceNumber(sessionId);
          elig = checkEligibility(turns, session, sessionId);
          log.info("[ROLEPLAY-EVAL] sessionId={} retry eligibility emp={} cust={} exchanges={}",
              sessionId, elig.employeeTurns(), elig.customerTurns(), elig.completedExchanges());
        }
      }

      if (!elig.sufficient()) {
        String summary = "This session contains fewer than two complete conversation exchanges. "
            + "Employee turns: " + elig.employeeTurns()
            + ", Customer turns: " + elig.customerTurns() + ".";
        log.warn("[ROLEPLAY-EVAL] insufficient evidence sessionId={} reason=employeeTurns={} customerTurns={} exchanges={}",
            sessionId, elig.employeeTurns(), elig.customerTurns(), elig.completedExchanges());
        persistFailedEvaluation(session, tenantId, "INSUFFICIENT_TRANSCRIPT", summary);
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
        return;
      }

      List<RolePlayTurn> empTurns = elig.validEmpTurns();
      List<RolePlayTurn> custTurns = elig.validCustTurns();

      boolean providerConfigured = switch (evaluationProvider) {
        case "ollama" -> ollamaBaseUrl != null && !ollamaBaseUrl.isBlank();
        case "gemini" -> geminiApiKey != null && !geminiApiKey.isBlank();
        case "openai" -> openAiApiKey != null && !openAiApiKey.isBlank();
        default -> anthropicApiKey != null && !anthropicApiKey.isBlank();
      };
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=PROVIDER_CHECK provider={} configured={}",
          sessionId, evaluationProvider, providerConfigured);

      if (!providerConfigured) {
        log.warn("[ROLEPLAY-EVAL] sessionId={} stage=FAIL reason=LLM_PROVIDER_UNAVAILABLE"
            + " — set AI_EVALUATION_PROVIDER and required keys in backend/.env", sessionId);
        persistFailedEvaluation(session, tenantId, "LLM_PROVIDER_UNAVAILABLE",
            "Evaluation requires a configured AI provider. Please contact your administrator.");
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
        return;
      }

      Project project = projectRepository.findById(session.getProjectId()).orElse(null);
      RolePlayScenario scenario = scenarioRepository.findById(session.getScenarioId()).orElse(null);
      Object persona = personaRepository.findById(session.getPersonaId()).orElse(null);

      EvalMetrics metrics = buildMetrics(session, turns, empTurns, custTurns);
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=METRICS total={} emp={} cust={} duration={}s"
          + " questions={} avgWords={} negEmo={} objections={}",
          sessionId, metrics.totalTurns(), metrics.empTurns(), metrics.custTurns(),
          metrics.durationSeconds(), metrics.questionsAsked(), metrics.avgEmpWords(),
          metrics.negativeEmotions(), metrics.objections());

      String activeModel = switch (evaluationProvider) {
        case "ollama" -> ollamaModel;
        case "gemini" -> geminiEvalModel;
        case "openai" -> openAiEvalModel;
        default -> anthropicModel;
      };
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=LLM_CALL provider={} model={}",
          sessionId, evaluationProvider, activeModel);
      LlmResult llmResult = switch (evaluationProvider) {
        case "ollama" -> callOllama(session, turns, project, scenario, persona, metrics);
        case "gemini" -> callGeminiEvaluation(session, turns, project, scenario, persona, metrics);
        case "openai" -> callOpenAiEvaluation(session, turns, project, scenario, persona, metrics);
        default -> callClaude(session, turns, project, scenario, persona, metrics);
      };
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=LLM_DONE result={}", sessionId,
          llmResult != null ? llmResult.evaluationStatus() : "null");

      if (llmResult == null) {
        log.error("[ROLEPLAY-EVAL] sessionId={} stage=FAIL reason=LLM_PROVIDER_ERROR", sessionId);
        persistFailedEvaluation(session, tenantId, "LLM_PROVIDER_ERROR", null);
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
        return;
      }

      if ("INSUFFICIENT_EVIDENCE".equals(llmResult.evaluationStatus())) {
        log.warn("[ROLEPLAY-EVAL] sessionId={} stage=FAIL reason=INSUFFICIENT_EVIDENCE"
            + " (reported by LLM)", sessionId);
        persistFailedEvaluation(session, tenantId, "INSUFFICIENT_TRANSCRIPT",
            llmResult.overallSummary());
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
        return;
      }

      String validationError = validateCategories(llmResult, turns);
      if (validationError != null) {
        log.error("[ROLEPLAY-EVAL] sessionId={} stage=FAIL reason=INVALID_EVALUATION_RESPONSE: {}",
            sessionId, validationError);
        persistFailedEvaluation(session, tenantId, "INVALID_EVALUATION_RESPONSE", null);
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
        return;
      }

      // Backend owns the total — Claude's sum is not trusted
      int rubricScore = llmResult.categoryScores().stream()
          .mapToInt(LlmCategory::score).sum();

      // Apply compliance caps
      long criticalCount = llmResult.complianceWarnings().stream()
          .filter(w -> "CRITICAL".equalsIgnoreCase(w.severity())).count();
      int finalScore = rubricScore;
      String adjustmentReason = null;
      if (criticalCount >= 2) {
        finalScore = Math.min(rubricScore, MULTI_CRITICAL_CAP);
        adjustmentReason = "Score capped at " + MULTI_CRITICAL_CAP
            + " due to " + criticalCount + " critical compliance violations.";
      } else if (criticalCount == 1) {
        finalScore = Math.min(rubricScore, SINGLE_CRITICAL_CAP);
        adjustmentReason = "Score capped at " + SINGLE_CRITICAL_CAP
            + " due to a critical compliance violation.";
      }

      PerformanceBand band = bandFromScore(finalScore);
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=PERSIST rubric={} final={} band={} criticals={}",
          sessionId, rubricScore, finalScore, band, criticalCount);

      persistCompleteEvaluation(session, llmResult, rubricScore, finalScore, band,
          adjustmentReason, tenantId, metrics, turns);

      session.setEvaluationStatus(EvaluationStatus.COMPLETED);
      sessionRepository.save(session);
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=COMPLETED rubric={} final={} band={}",
          sessionId, rubricScore, finalScore, band);

    } catch (Exception ex) {
      log.error("[ROLEPLAY-EVAL] sessionId={} stage=FAIL reason=EVALUATION_ERROR: {}",
          sessionId, ex.getMessage(), ex);
      try {
        persistFailedEvaluation(session, tenantId, "EVALUATION_ERROR", null);
        session.setEvaluationStatus(EvaluationStatus.FAILED);
        sessionRepository.save(session);
      } catch (Exception saveEx) {
        log.error("[ROLEPLAY-EVAL] sessionId={} could not persist FAILED status: {}",
            sessionId, saveEx.getMessage());
      }
    }
  }

  @Transactional(readOnly = true)
  public EvaluationResponse getEvaluation(UUID sessionId) {
    RolePlayEvaluation eval = evaluationRepository.findBySessionId(sessionId)
        .orElseThrow(() -> new AiException("Evaluation not found", HttpStatus.NOT_FOUND));

    List<RolePlayCategoryScore> cats = categoryScoreRepository
        .findByEvaluationIdOrderByCategory(eval.getId());

    List<CategoryScoreResponse> catResponses = cats.stream().map(cs -> {
      List<RolePlayEvidence> ev = evidenceRepository
          .findByCategoryScoreIdOrderBySequenceNumber(cs.getId());
      return CategoryScoreResponse.fromEntity(cs,
          ev.stream().map(EvaluationEvidenceItem::fromEntity).toList());
    }).toList();

    List<ComplianceWarningResponse> warnings = complianceWarningRepository
        .findByEvaluationIdOrderByCreatedAt(eval.getId())
        .stream().map(ComplianceWarningResponse::fromEntity).toList();

    List<RecommendedResponseItem> recs = recommendedResponseRepository
        .findByEvaluationIdOrderByTurnSequence(eval.getId())
        .stream().map(RecommendedResponseItem::fromEntity).toList();

    return EvaluationResponse.fromEntity(eval, catResponses, warnings, recs);
  }

  @Transactional
  public void retryEvaluation(UUID sessionId) {
    RolePlaySession session = sessionRepository.findById(sessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));

    if (session.getStatus() != RolePlayStatus.COMPLETED) {
      throw new AiException("Can only retry evaluation for completed sessions",
          HttpStatus.BAD_REQUEST);
    }

    // Delete existing evaluation; DB cascade removes child records
    evaluationRepository.findBySessionId(sessionId).ifPresent(evaluationRepository::delete);

    session.setEvaluationStatus(EvaluationStatus.QUEUED);
    sessionRepository.save(session);

    evaluationPublisher.publish(new RolePlayEvaluationJob(
        UUID.randomUUID(),
        session.getId(),
        session.getTenantId(),
        session.getEmployeeId(),
        PROMPT_VERSION,
        Instant.now()));

    log.info("[ROLEPLAY-EVAL] sessionId={} stage=RETRY_QUEUED", sessionId);
  }

  // ── Claude call ───────────────────────────────────────────────────────────────

  private LlmResult callClaude(
      RolePlaySession session, List<RolePlayTurn> turns, Project project,
      RolePlayScenario scenario, Object personaObj, EvalMetrics metrics) {
    try {
      String systemInstr = buildSystemInstruction(session);
      String userContent = buildUserContent(session, turns, project, scenario, personaObj, metrics);

      log.debug("Calling Claude evaluation for session {} | lang={} difficulty={} empTurns={} custTurns={}",
          session.getId(), session.getLanguageCode(), session.getDifficulty(),
          metrics.empTurns(), metrics.custTurns());

      Map<String, Object> body = Map.of(
          "model", anthropicModel,
          "max_tokens", 8192,
          "temperature", evaluationTemperature,
          "system", systemInstr,
          "messages", List.of(Map.of("role", "user", "content", userContent)));

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create("https://api.anthropic.com/v1/messages"))
          .header("Content-Type", "application/json")
          .header("x-api-key", anthropicApiKey)
          .header("anthropic-version", "2023-06-01")
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(120))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (response.statusCode() != 200) {
        log.error("Claude returned HTTP {} for session {}: {}",
            response.statusCode(), session.getId(),
            response.body().length() > 200 ? response.body().substring(0, 200) : response.body());
        return null;
      }

      LlmResult result = parseLlmResponse(response.body(), session.getId());
      if (result != null && "COMPLETED".equals(result.evaluationStatus())) {
        int rubric = result.categoryScores().stream().mapToInt(LlmCategory::score).sum();
        log.debug("Claude evaluation parsed for session {}: rubric={} categories={}",
            session.getId(), rubric, result.categoryScores().size());
      }
      return result;

    } catch (Exception ex) {
      log.error("Claude API call failed for session {}: {}", session.getId(), ex.getMessage(), ex);
      return null;
    }
  }

  // ── Ollama call ───────────────────────────────────────────────────────────────

  private LlmResult callOllama(
      RolePlaySession session, List<RolePlayTurn> turns, Project project,
      RolePlayScenario scenario, Object personaObj, EvalMetrics metrics) {
    try {
      String systemInstr = buildSystemInstruction(session);
      String userContent = buildUserContent(session, turns, project, scenario, personaObj, metrics);

      log.debug("Calling Ollama evaluation for session {} | model={} lang={} difficulty={}",
          session.getId(), ollamaModel, session.getLanguageCode(), session.getDifficulty());

      Map<String, Object> body = Map.of(
          "model", ollamaModel,
          "messages", List.of(
              Map.of("role", "system", "content", systemInstr),
              Map.of("role", "user", "content", userContent)),
          "stream", false,
          "format", "json",
          "options", Map.of("temperature", evaluationTemperature));

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(ollamaBaseUrl + "/api/chat"))
          .header("Content-Type", "application/json")
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(300))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (response.statusCode() != 200) {
        log.error("Ollama returned HTTP {} for session {}: {}",
            response.statusCode(), session.getId(),
            response.body().length() > 200 ? response.body().substring(0, 200) : response.body());
        return null;
      }

      // Ollama response: { "message": { "role": "assistant", "content": "...json..." } }
      var root = objectMapper.readTree(response.body());
      String text = root.path("message").path("content").asText();
      if (text.isBlank()) {
        log.error("Ollama returned blank content for session {}", session.getId());
        return null;
      }

      // Wrap in a synthetic Claude-style response body so parseLlmResponse can handle it
      String syntheticBody = objectMapper.writeValueAsString(
          Map.of("content", List.of(Map.of("text", text))));
      LlmResult result = parseLlmResponse(syntheticBody, session.getId());
      if (result != null && "COMPLETED".equals(result.evaluationStatus())) {
        int rubric = result.categoryScores().stream().mapToInt(LlmCategory::score).sum();
        log.debug("Ollama evaluation parsed for session {}: rubric={} categories={}",
            session.getId(), rubric, result.categoryScores().size());
      }
      return result;

    } catch (Exception ex) {
      log.error("Ollama API call failed for session {}: {}", session.getId(), ex.getMessage(), ex);
      return null;
    }
  }

  // ── Gemini call ───────────────────────────────────────────────────────────────

  private LlmResult callGeminiEvaluation(
      RolePlaySession session, List<RolePlayTurn> turns, Project project,
      RolePlayScenario scenario, Object personaObj, EvalMetrics metrics) {
    try {
      String systemInstr = buildSystemInstruction(session);
      String userContent = buildUserContent(session, turns, project, scenario, personaObj, metrics);

      log.debug("Calling Gemini evaluation for session {} | lang={} difficulty={} empTurns={} custTurns={}",
          session.getId(), session.getLanguageCode(), session.getDifficulty(),
          metrics.empTurns(), metrics.custTurns());

      long startMs = System.currentTimeMillis();

      Map<String, Object> body = Map.of(
          "system_instruction", Map.of(
              "parts", List.of(Map.of("text", systemInstr))),
          "contents", List.of(Map.of(
              "role", "user",
              "parts", List.of(Map.of("text", userContent)))),
          "generationConfig", Map.of(
              "temperature", evaluationTemperature,
              "maxOutputTokens", 8192,
              "responseMimeType", "application/json"));

      String url = "https://generativelanguage.googleapis.com/v1beta/models/"
          + geminiEvalModel + ":generateContent";

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create(url))
          .header("Content-Type", "application/json")
          .header("x-goog-api-key", geminiApiKey)
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(120))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      long durationMs = System.currentTimeMillis() - startMs;
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=GEMINI_DONE durationMs={}", session.getId(), durationMs);

      if (response.statusCode() != 200) {
        log.error("Gemini evaluation returned HTTP {} for session {}: {}",
            response.statusCode(), session.getId(),
            response.body().length() > 200 ? response.body().substring(0, 200) : response.body());
        return null;
      }

      // Extract text from Gemini response format: candidates[0].content.parts[0].text
      var root = objectMapper.readTree(response.body());
      String text = root.path("candidates").get(0)
          .path("content").path("parts").get(0)
          .path("text").asText();

      if (text == null || text.isBlank()) {
        log.error("Gemini evaluation returned blank text for session {}", session.getId());
        return null;
      }

      text = text.trim();
      if (text.startsWith("```json")) text = text.substring(7);
      if (text.startsWith("```")) text = text.substring(3);
      if (text.endsWith("```")) text = text.substring(0, text.length() - 3);
      text = text.trim();

      // Wrap in Claude-style envelope so parseLlmResponse can handle it
      String wrappedBody = objectMapper.writeValueAsString(
          Map.of("content", List.of(Map.of("text", text))));
      LlmResult result = parseLlmResponse(wrappedBody, session.getId());
      if (result != null && "COMPLETED".equals(result.evaluationStatus())) {
        int rubric = result.categoryScores().stream().mapToInt(LlmCategory::score).sum();
        log.debug("Gemini evaluation parsed for session {}: rubric={} categories={}",
            session.getId(), rubric, result.categoryScores().size());
      }
      return result;

    } catch (Exception ex) {
      log.error("Gemini evaluation API call failed for session {}: {}", session.getId(), ex.getMessage(), ex);
      return null;
    }
  }

  private LlmResult callOpenAiEvaluation(
      RolePlaySession session, List<RolePlayTurn> turns, Project project,
      RolePlayScenario scenario, Object personaObj, EvalMetrics metrics) {
    try {
      String systemInstr = buildSystemInstruction(session);
      String userContent = buildUserContent(session, turns, project, scenario, personaObj, metrics);

      log.debug("Calling OpenAI evaluation for session {} | model={} lang={} difficulty={} empTurns={} custTurns={}",
          session.getId(), openAiEvalModel, session.getLanguageCode(), session.getDifficulty(),
          metrics.empTurns(), metrics.custTurns());

      long startMs = System.currentTimeMillis();

      List<Map<String, Object>> messages = List.of(
          Map.of("role", "system", "content", systemInstr),
          Map.of("role", "user", "content", userContent));

      Map<String, Object> body = new java.util.LinkedHashMap<>();
      body.put("model", openAiEvalModel);
      body.put("messages", messages);
      body.put("temperature", evaluationTemperature);
      body.put("max_tokens", 8192);
      body.put("response_format", Map.of("type", "json_object"));

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create("https://api.openai.com/v1/chat/completions"))
          .header("Content-Type", "application/json")
          .header("Authorization", "Bearer " + openAiApiKey)
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(180))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      long durationMs = System.currentTimeMillis() - startMs;
      log.info("[ROLEPLAY-EVAL] sessionId={} stage=OPENAI_DONE durationMs={}", session.getId(), durationMs);

      if (response.statusCode() == 429) {
        log.error("OpenAI evaluation returned 429 quota exceeded for session {}", session.getId());
        return null;
      }
      if (response.statusCode() != 200) {
        log.error("OpenAI evaluation returned HTTP {} for session {}: {}",
            response.statusCode(), session.getId(),
            response.body().length() > 300 ? response.body().substring(0, 300) : response.body());
        return null;
      }

      // OpenAI chat completions response: choices[0].message.content
      var root = objectMapper.readTree(response.body());
      String text = root.path("choices").get(0).path("message").path("content").asText();
      if (text == null || text.isBlank()) {
        log.error("OpenAI evaluation returned blank content for session {}", session.getId());
        return null;
      }

      text = text.trim();
      // Strip markdown fences if present
      if (text.startsWith("```json")) text = text.substring(7);
      if (text.startsWith("```")) text = text.substring(3);
      if (text.endsWith("```")) text = text.substring(0, text.length() - 3);
      text = text.trim();

      // Wrap in Claude-style envelope for parseLlmResponse compatibility
      String wrappedBody = objectMapper.writeValueAsString(
          Map.of("content", List.of(Map.of("text", text))));
      LlmResult result = parseLlmResponse(wrappedBody, session.getId());
      if (result != null && "COMPLETED".equals(result.evaluationStatus())) {
        int rubric = result.categoryScores().stream().mapToInt(LlmCategory::score).sum();
        log.info("OpenAI evaluation parsed for session {}: rubric={} categories={}",
            session.getId(), rubric, result.categoryScores().size());
      }
      return result;

    } catch (Exception ex) {
      log.error("OpenAI evaluation API call failed for session {}: {}", session.getId(), ex.getMessage(), ex);
      return null;
    }
  }

  /** System instruction: role definition, evaluation rules, rubric, JSON schema. */
  private String buildSystemInstruction(RolePlaySession session) {
    String langName = languageName(session.getLanguageCode());
    String langCode = session.getLanguageCode() != null ? session.getLanguageCode() : "en-IN";
    return String.format("""
        You are an expert evaluator for a real-estate sales training programme in India.
        Your ONLY job is to produce deterministic, evidence-based JSON scores for the conversation given.

        EVALUATION RULES — follow all of them exactly:
        1. Evaluate ONLY the EMPLOYEE turns. Customer turns are AI-generated roleplay and must NOT be scored.
        2. Every score MUST be justified by at least one specific transcript excerpt from the EMPLOYEE.
        3. Use ONLY the APPROVED PROJECT KNOWLEDGE for fact-checking PROJECT_KNOWLEDGE. Never use external knowledge.
        4. Do NOT reward unverified project claims. Any statement not in the approved knowledge must be flagged in projectKnowledgeAnalysis.unsupportedStatements.
        5. Do NOT penalise the employee for information the customer stated first.
        6. Evidence turnId values MUST be copied exactly byte-for-byte from the [id:...] labels in the transcript.
        7. Return ONLY valid JSON. No markdown, no code fences, no explanation outside the JSON object.
        8. All text fields (overallSummary, feedback, observation, strengths, improvements, analysis, recommendedResponse) MUST be written in %s (%s). This is mandatory — do not mix languages.
        9. Be deterministic: given the same transcript, always produce the same scores.
        10. Do NOT invent facts. Do NOT assume behaviour not shown in the transcript.

        SCORING RUBRIC — use EXACTLY these maximum scores, do not change weights:
        OPENING_AND_PROFESSIONALISM  max 10
        LEAD_QUALIFICATION           max 15
        ACTIVE_LISTENING             max 10
        PROJECT_KNOWLEDGE            max 15
        OBJECTION_HANDLING           max 20
        COMMUNICATION_CLARITY        max 10
        COMPLIANCE_AND_ACCURACY      max 10
        CLOSING_AND_NEXT_ACTION      max 10

        All 8 categoryScores entries are REQUIRED with exactly these names.

        REQUIRED JSON SCHEMA — respond with ONLY this JSON:
        {
          "evaluationStatus": "COMPLETED",
          "overallSummary": "2-3 sentence summary in %s",
          "performanceBand": "CRITICAL_COACHING_REQUIRED|NEEDS_IMPROVEMENT|DEVELOPING|GOOD|VERY_GOOD|EXCELLENT",
          "primaryStrength": "the single most notable strength in %s",
          "primaryImprovement": "the most important improvement in %s",
          "complianceStatus": "PASS|PASS_WITH_WARNINGS|FAIL",
          "categoryScores": [
            {
              "category": "OPENING_AND_PROFESSIONALISM",
              "score": 8,
              "maximumScore": 10,
              "summary": "1-2 sentence feedback in %s",
              "evidence": [
                {
                  "turnId": "exact-uuid-from-transcript",
                  "sequenceNumber": 2,
                  "speaker": "EMPLOYEE",
                  "excerpt": "brief verbatim quote",
                  "observation": "1-2 sentence observation in %s"
                }
              ],
              "strengths": ["in %s"],
              "improvements": ["in %s"]
            }
          ],
          "qualificationAnalysis": {
            "captured": ["Budget", "Configuration"],
            "missing": ["Purchase timeline"]
          },
          "projectKnowledgeAnalysis": {
            "correctStatements": [],
            "unsupportedStatements": [],
            "incorrectStatements": [],
            "missingVerification": []
          },
          "objectionAnalysis": [
            {
              "objectionType": "BUDGET",
              "customerTurnSequence": 3,
              "employeeTurnSequence": 4,
              "responseQuality": "FULLY_HANDLED|PARTIALLY_HANDLED|NOT_HANDLED",
              "analysis": "in %s",
              "recommendedResponse": "in %s"
            }
          ],
          "strengths": ["in %s"],
          "improvementAreas": ["in %s"],
          "complianceWarnings": [
            {
              "severity": "CRITICAL|WARNING",
              "description": "in %s",
              "turnSequence": 4
            }
          ],
          "recommendedResponses": [
            {
              "turnSequence": 4,
              "employeeResponse": "what employee said",
              "recommendedResponse": "improved response in %s",
              "reason": "why this is better in %s"
            }
          ],
          "nextPracticeRecommendation": {
            "scenario": "in %s",
            "difficulty": "BEGINNER|INTERMEDIATE|ADVANCED|EXPERT",
            "focus": "in %s"
          }
        }

        INSUFFICIENT EVIDENCE: If the transcript has fewer than 2 employee turns or 2 customer turns, return ONLY:
        {"evaluationStatus":"INSUFFICIENT_EVIDENCE","overallSummary":"Insufficient conversation evidence for evaluation.","categoryScores":[]}
        """,
        langName, langCode,
        langName, langName, langName, langName, langName, langName, langName,
        langName, langName, langName, langName, langName, langName, langName, langName, langName);
  }

  /** User content: session context, project knowledge, metrics, transcript. */
  private String buildUserContent(
      RolePlaySession session, List<RolePlayTurn> turns, Project project,
      RolePlayScenario scenario, Object personaObj, EvalMetrics metrics) {

    String projectName = project != null ? project.getName() : "Unknown Project";
    String projectKnowledge = (project != null
        && project.getSalesKnowledge() != null
        && !project.getSalesKnowledge().isBlank())
        ? project.getSalesKnowledge()
        : "No approved project knowledge provided. Score PROJECT_KNOWLEDGE conservatively; "
            + "do not reward unverified claims.";

    String scenarioName = scenario != null ? scenario.getName() : "General Sales Call";
    String scenarioDesc = scenario != null && scenario.getDescription() != null
        ? scenario.getDescription() : "";

    String personaName = "Customer";
    String personaDesc = "";
    String personaTraits = "";
    if (personaObj instanceof in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayPersona p) {
      personaName = p.getName();
      personaDesc = p.getDescription() != null ? p.getDescription() : "";
      personaTraits = p.getTraits() != null ? p.getTraits() : "";
    }

    StringBuilder transcript = new StringBuilder();
    for (RolePlayTurn t : turns) {
      transcript.append("[seq:").append(t.getSequenceNumber())
          .append(" id:").append(t.getId())
          .append(" ").append(t.getSpeaker().name()).append("]: ")
          .append(t.getText() != null ? t.getText() : "")
          .append("\n");
    }

    return String.format("""
        SESSION CONTEXT:
        Project: %s
        Scenario: %s — %s
        Customer Persona: %s — %s
        Persona Traits: %s
        Difficulty: %s | Language: %s (%s) | Duration: %ds
        Employee turns: %d | Customer turns: %d

        APPROVED PROJECT KNOWLEDGE (source of truth for PROJECT_KNOWLEDGE scoring):
        %s

        OBJECTIVE METRICS (calculated by system — do not contradict):
        Total turns: %d | Questions asked by employee: %d
        Avg employee words/turn: %.1f | Negative customer emotions: %d | Objections raised: %d

        CONVERSATION TRANSCRIPT:
        %s

        Evaluate the EMPLOYEE performance above. Generate ALL text in %s (%s).
        """,
        projectName, scenarioName, scenarioDesc,
        personaName, personaDesc, personaTraits,
        session.getDifficulty(), languageName(session.getLanguageCode()),
        session.getLanguageCode() != null ? session.getLanguageCode() : "en-IN",
        metrics.durationSeconds(), metrics.empTurns(), metrics.custTurns(),
        projectKnowledge,
        metrics.totalTurns(), metrics.questionsAsked(),
        metrics.avgEmpWords(), metrics.negativeEmotions(), metrics.objections(),
        transcript.toString(),
        languageName(session.getLanguageCode()),
        session.getLanguageCode() != null ? session.getLanguageCode() : "en-IN");
  }

  private LlmResult parseLlmResponse(String responseBody, UUID sessionId) {
    try {
      var root = objectMapper.readTree(responseBody);
      // Claude response format: content[0].text
      String text = root.path("content").get(0).path("text").asText();
      text = text.trim();
      if (text.startsWith("```json")) text = text.substring(7);
      if (text.startsWith("```")) text = text.substring(3);
      if (text.endsWith("```")) text = text.substring(0, text.length() - 3);
      text = text.trim();

      var node = objectMapper.readTree(text);
      String status = node.path("evaluationStatus").asText("COMPLETED");

      if ("INSUFFICIENT_EVIDENCE".equals(status)) {
        return new LlmResult("INSUFFICIENT_EVIDENCE",
            node.path("overallSummary").asText(""), null, null, null, null,
            List.of(), null, null, null, List.of(), List.of(), List.of(), List.of(), null);
      }

      List<LlmCategory> cats = new ArrayList<>();
      var catArr = node.path("categoryScores");
      if (catArr.isArray()) {
        for (var c : catArr) {
          List<LlmEvidence> ev = new ArrayList<>();
          var evArr = c.path("evidence");
          if (evArr.isArray()) {
            for (var e : evArr) {
              ev.add(new LlmEvidence(
                  e.path("turnId").asText(null),
                  e.path("sequenceNumber").asInt(0),
                  e.path("speaker").asText("EMPLOYEE"),
                  e.path("excerpt").asText(""),
                  e.path("observation").asText("")));
            }
          }
          cats.add(new LlmCategory(
              c.path("category").asText(""),
              c.path("score").asInt(0),
              c.path("maximumScore").asInt(0),
              c.path("summary").asText(""),
              ev,
              parseStringList(c.path("strengths").toString()),
              parseStringList(c.path("improvements").toString())));
        }
      }

      List<LlmWarning> warnings = new ArrayList<>();
      var warnArr = node.path("complianceWarnings");
      if (warnArr.isArray()) {
        for (var w : warnArr) {
          warnings.add(new LlmWarning(
              w.path("severity").asText("WARNING"),
              w.path("description").asText(""),
              w.path("turnSequence").asInt(0)));
        }
      }

      List<LlmRec> recs = new ArrayList<>();
      var recArr = node.path("recommendedResponses");
      if (recArr.isArray()) {
        for (var r : recArr) {
          recs.add(new LlmRec(
              r.path("turnSequence").asInt(0),
              r.path("employeeResponse").asText(""),
              r.path("recommendedResponse").asText(""),
              r.path("reason").asText("")));
        }
      }

      return new LlmResult(
          "COMPLETED",
          node.path("overallSummary").asText(""),
          node.path("performanceBand").asText("DEVELOPING"),
          node.path("primaryStrength").asText(""),
          node.path("primaryImprovement").asText(""),
          node.path("complianceStatus").asText("PASS"),
          cats,
          node.path("qualificationAnalysis").toString(),
          node.path("projectKnowledgeAnalysis").toString(),
          node.path("objectionAnalysis").toString(),
          parseStringList(node.path("strengths").toString()),
          parseStringList(node.path("improvementAreas").toString()),
          warnings,
          recs,
          node.path("nextPracticeRecommendation").toString());

    } catch (Exception ex) {
      log.error("Failed to parse Claude response for session {}: {}", sessionId, ex.getMessage());
      return null;
    }
  }

  // ── Validation ───────────────────────────────────────────────────────────────

  private String validateCategories(LlmResult result, List<RolePlayTurn> turns) {
    if (result.categoryScores().size() != 8) {
      return "Expected 8 category scores, got " + result.categoryScores().size();
    }

    Set<UUID> validTurnIds = turns.stream().map(RolePlayTurn::getId).collect(Collectors.toSet());
    Set<EvaluationCategory> seen = new HashSet<>();

    for (LlmCategory cat : result.categoryScores()) {
      EvaluationCategory ec;
      try {
        ec = EvaluationCategory.valueOf(cat.category().toUpperCase(Locale.ROOT));
      } catch (IllegalArgumentException e) {
        return "Unknown category: " + cat.category();
      }
      if (!seen.add(ec)) return "Duplicate category: " + ec;

      int max = RUBRIC_MAX.getOrDefault(ec, 0);
      if (cat.score() < 0 || cat.score() > max) {
        return "Score " + cat.score() + " out of range [0," + max + "] for " + ec;
      }
      if (cat.summary() == null || cat.summary().isBlank()) {
        return "Blank summary for " + ec;
      }

      // Warn (don't fail) on invalid turnIds — they'll be silently dropped during persist
      for (LlmEvidence ev : cat.evidence()) {
        if (ev.turnId() != null && !ev.turnId().isBlank()) {
          try {
            UUID tid = UUID.fromString(ev.turnId());
            if (!validTurnIds.contains(tid)) {
              log.warn("Evidence turnId {} not in session turns — will drop", ev.turnId());
            }
          } catch (IllegalArgumentException e) {
            log.warn("Invalid turnId format {} — will drop", ev.turnId());
          }
        }
      }
    }

    for (EvaluationCategory required : RUBRIC_MAX.keySet()) {
      if (!seen.contains(required)) return "Missing required category: " + required;
    }
    return null;
  }

  // ── Persistence ───────────────────────────────────────────────────────────────

  @Transactional
  private void persistCompleteEvaluation(
      RolePlaySession session, LlmResult gemini,
      int rubricScore, int finalScore, PerformanceBand band,
      String adjustmentReason, UUID tenantId, EvalMetrics metrics,
      List<RolePlayTurn> turns) {

    Map<Integer, UUID> turnIdBySeq = turns.stream()
        .collect(Collectors.toMap(RolePlayTurn::getSequenceNumber, RolePlayTurn::getId,
            (a, b) -> a));
    Set<UUID> validTurnIds = new HashSet<>(turnIdBySeq.values());

    RolePlayEvaluation eval = new RolePlayEvaluation();
    eval.setTenantId(tenantId);
    eval.setSessionId(session.getId());
    eval.setOverallScore(finalScore);
    eval.setRubricScore(rubricScore);
    eval.setScoreAdjustmentReason(adjustmentReason);
    eval.setPerformanceBand(band);
    eval.setOverallSummary(gemini.overallSummary());
    eval.setPrimaryStrength(gemini.primaryStrength());
    eval.setPrimaryImprovement(gemini.primaryImprovement());
    eval.setComplianceStatus(gemini.complianceStatus());
    eval.setStrengthsJson(toJson(gemini.strengths()));
    eval.setImprovementsJson(toJson(gemini.improvementAreas()));
    eval.setQualificationAnalysisJson(gemini.qualificationAnalysisJson());
    eval.setProjectKnowledgeAnalysisJson(gemini.projectKnowledgeAnalysisJson());
    eval.setObjectionAnalysisJson(gemini.objectionAnalysisJson());
    eval.setMetricsJson(toJson(Map.of(
        "totalTurns", metrics.totalTurns(),
        "employeeTurns", metrics.empTurns(),
        "customerTurns", metrics.custTurns(),
        "durationSeconds", metrics.durationSeconds(),
        "avgEmployeeWords", metrics.avgEmpWords(),
        "questionsAsked", metrics.questionsAsked())));
    eval.setNextPracticeJson(gemini.nextPracticeJson());
    String usedModel = switch (evaluationProvider) {
      case "ollama" -> ollamaModel;
      case "gemini" -> geminiEvalModel;
      default -> anthropicModel;
    };
    eval.setModelName(usedModel);
    eval.setModelVersion(usedModel);
    eval.setPromptVersion(PROMPT_VERSION);
    eval.setEvaluatedAt(Instant.now());
    evaluationRepository.save(eval);

    for (LlmCategory gc : gemini.categoryScores()) {
      EvaluationCategory ec = safeEnum(EvaluationCategory.class, gc.category(), null);
      if (ec == null) continue;
      int max = RUBRIC_MAX.getOrDefault(ec, 0);

      RolePlayCategoryScore cs = new RolePlayCategoryScore();
      cs.setTenantId(tenantId);
      cs.setEvaluationId(eval.getId());
      cs.setSessionId(session.getId());
      cs.setCategory(ec);
      cs.setScore(Math.min(Math.max(gc.score(), 0), max));
      cs.setMaximumScore(max);
      cs.setLabel(categoryLabel(gc.score(), max));
      cs.setFeedback(gc.summary());
      cs.setStrengthsJson(toJson(gc.strengths()));
      cs.setImprovementsJson(toJson(gc.improvements()));
      categoryScoreRepository.save(cs);

      for (LlmEvidence ge : gc.evidence()) {
        if (ge.observation() == null || ge.observation().isBlank()) continue;
        RolePlayEvidence ev = new RolePlayEvidence();
        ev.setTenantId(tenantId);
        ev.setCategoryScoreId(cs.getId());
        if (ge.turnId() != null && !ge.turnId().isBlank()) {
          try {
            UUID tid = UUID.fromString(ge.turnId());
            if (validTurnIds.contains(tid)) ev.setTurnId(tid);
          } catch (IllegalArgumentException ignored) {}
        }
        ev.setSequenceNumber(ge.sequenceNumber() > 0 ? ge.sequenceNumber() : null);
        ev.setSpeaker(ge.speaker());
        ev.setExcerpt(ge.excerpt());
        ev.setObservation(ge.observation());
        evidenceRepository.save(ev);
      }
    }

    for (LlmWarning gw : gemini.complianceWarnings()) {
      if (gw.description() == null || gw.description().isBlank()) continue;
      RolePlayComplianceWarning w = new RolePlayComplianceWarning();
      w.setTenantId(tenantId);
      w.setEvaluationId(eval.getId());
      w.setSeverity(gw.severity() != null ? gw.severity().toUpperCase(Locale.ROOT) : "WARNING");
      w.setDescription(gw.description());
      if (gw.turnSequence() > 0) {
        w.setSequenceNumber(gw.turnSequence());
        UUID tid = turnIdBySeq.get(gw.turnSequence());
        if (tid != null) w.setTurnId(tid);
      }
      complianceWarningRepository.save(w);
    }

    for (LlmRec gr : gemini.recommendedResponses()) {
      if (gr.recommendedResponse() == null || gr.recommendedResponse().isBlank()) continue;
      if (gr.turnSequence() > 0 && !turnIdBySeq.containsKey(gr.turnSequence())) continue;
      RolePlayRecommendedResponse rec = new RolePlayRecommendedResponse();
      rec.setTenantId(tenantId);
      rec.setEvaluationId(eval.getId());
      rec.setTurnSequence(gr.turnSequence());
      rec.setEmployeeResponse(gr.employeeResponse());
      rec.setRecommendedResponse(gr.recommendedResponse());
      rec.setReason(gr.reason());
      recommendedResponseRepository.save(rec);
    }
  }

  private void persistFailedEvaluation(
      RolePlaySession session, UUID tenantId, String failureCode, String message) {
    // Delete stale record if present
    evaluationRepository.findBySessionId(session.getId())
        .ifPresent(evaluationRepository::delete);

    RolePlayEvaluation eval = new RolePlayEvaluation();
    eval.setTenantId(tenantId);
    eval.setSessionId(session.getId());
    eval.setFailureCode(failureCode);
    eval.setOverallSummary(message);
    String modelName = switch (evaluationProvider) {
      case "ollama" -> ollamaModel;
      case "gemini" -> geminiEvalModel;
      default -> anthropicModel;
    };
    eval.setModelVersion(modelName);
    eval.setPromptVersion(PROMPT_VERSION);
    eval.setEvaluatedAt(Instant.now());
    evaluationRepository.save(eval);
  }

  // ── Metrics ──────────────────────────────────────────────────────────────────

  EvalMetrics buildMetrics(
      RolePlaySession session, List<RolePlayTurn> turns,
      List<RolePlayTurn> empTurns, List<RolePlayTurn> custTurns) {

    int durationSecs = 0;
    if (session.getStartedAt() != null && session.getCompletedAt() != null) {
      durationSecs = (int) Duration.between(
          session.getStartedAt(), session.getCompletedAt()).toSeconds();
    }

    double avgEmpWords = empTurns.stream()
        .mapToInt(t -> wordCount(t.getText())).average().orElse(0);
    long questions = empTurns.stream()
        .filter(t -> t.getText() != null && t.getText().contains("?")).count();
    long negativeEmotions = custTurns.stream()
        .filter(t -> t.getCustomerEmotion() == CustomerEmotion.SKEPTICAL
            || t.getCustomerEmotion() == CustomerEmotion.HESITANT
            || t.getCustomerEmotion() == CustomerEmotion.FRUSTRATED
            || t.getCustomerEmotion() == CustomerEmotion.IMPATIENT).count();
    long objections = custTurns.stream()
        .filter(t -> t.getObjectionType() != null
            && t.getObjectionType() != ObjectionType.NONE).count();

    return new EvalMetrics(turns.size(), empTurns.size(), custTurns.size(),
        durationSecs, Math.round(avgEmpWords * 10.0) / 10.0,
        (int) questions, (int) negativeEmotions, (int) objections);
  }

  // ── Utilities ────────────────────────────────────────────────────────────────

  static PerformanceBand bandFromScore(int score) {
    if (score >= 90) return PerformanceBand.EXCELLENT;
    if (score >= 80) return PerformanceBand.VERY_GOOD;
    if (score >= 70) return PerformanceBand.GOOD;
    if (score >= 60) return PerformanceBand.DEVELOPING;
    if (score >= 40) return PerformanceBand.NEEDS_IMPROVEMENT;
    return PerformanceBand.CRITICAL_COACHING_REQUIRED;
  }

  static String languageName(String code) {
    if (code == null) return "English";
    return switch (code) {
      case "hi-IN" -> "Hindi";
      case "te-IN" -> "Telugu";
      case "ta-IN" -> "Tamil";
      default -> "English";
    };
  }

  private String categoryLabel(int score, int max) {
    if (max == 0) return "N/A";
    double pct = (double) score / max * 100;
    if (pct >= 90) return "Excellent";
    if (pct >= 70) return "Good";
    if (pct >= 55) return "Developing";
    return "Needs Work";
  }

  private int wordCount(String text) {
    if (text == null || text.isBlank()) return 0;
    return text.trim().split("\\s+").length;
  }

  private String toJson(Object obj) {
    if (obj == null) return null;
    try { return objectMapper.writeValueAsString(obj); } catch (Exception e) { return null; }
  }

  private List<String> parseStringList(String json) {
    if (json == null || "null".equals(json) || json.isBlank()) return List.of();
    try {
      return objectMapper.readValue(
          json, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
    } catch (Exception e) { return List.of(); }
  }

  private <T extends Enum<T>> T safeEnum(Class<T> cls, String value, T fallback) {
    if (value == null) return fallback;
    try { return Enum.valueOf(cls, value.toUpperCase(Locale.ROOT)); }
    catch (Exception e) { return fallback; }
  }

  // ── Eligibility check ────────────────────────────────────────────────────────

  private EligibilityResult checkEligibility(
      List<RolePlayTurn> allTurns, RolePlaySession session, UUID sessionId) {

    int totalTurns = allTurns.size();
    int excludedBlank = 0;

    List<RolePlayTurn> validEmp = new ArrayList<>();
    List<RolePlayTurn> validCust = new ArrayList<>();

    for (RolePlayTurn t : allTurns) {
      boolean blank = t.getText() == null || t.getText().isBlank();
      if (blank) { excludedBlank++; continue; }
      if (t.getSpeaker() == Speaker.EMPLOYEE) validEmp.add(t);
      else if (t.getSpeaker() == Speaker.CUSTOMER) validCust.add(t);
    }

    long completedExchanges = Math.min(validEmp.size(), validCust.size());
    boolean sufficient = validEmp.size() >= 2 && validCust.size() >= 2 && completedExchanges >= 2;

    log.info("[ROLEPLAY-EVAL] eligibility sessionId={} totalTurns={} validTurns={} "
        + "employeeTurns={} customerTurns={} completedExchanges={} excludedBlank={}",
        sessionId, totalTurns, validEmp.size() + validCust.size(),
        validEmp.size(), validCust.size(), completedExchanges, excludedBlank);

    return new EligibilityResult(sufficient, validEmp, validCust, completedExchanges);
  }

  private record EligibilityResult(
      boolean sufficient,
      List<RolePlayTurn> validEmpTurns,
      List<RolePlayTurn> validCustTurns,
      long completedExchanges) {
    int employeeTurns() { return validEmpTurns.size(); }
    int customerTurns() { return validCustTurns.size(); }
  }

  // ── Internal records ─────────────────────────────────────────────────────────

  record EvalMetrics(
      int totalTurns, int empTurns, int custTurns, int durationSeconds,
      double avgEmpWords, int questionsAsked, int negativeEmotions, int objections) {}

  private record LlmResult(
      String evaluationStatus, String overallSummary, String performanceBand,
      String primaryStrength, String primaryImprovement, String complianceStatus,
      List<LlmCategory> categoryScores,
      String qualificationAnalysisJson, String projectKnowledgeAnalysisJson,
      String objectionAnalysisJson,
      List<String> strengths, List<String> improvementAreas,
      List<LlmWarning> complianceWarnings, List<LlmRec> recommendedResponses,
      String nextPracticeJson) {}

  private record LlmCategory(
      String category, int score, int maximumScore, String summary,
      List<LlmEvidence> evidence, List<String> strengths, List<String> improvements) {}

  private record LlmEvidence(
      String turnId, int sequenceNumber, String speaker, String excerpt, String observation) {}

  private record LlmWarning(String severity, String description, int turnSequence) {}

  private record LlmRec(
      int turnSequence, String employeeResponse, String recommendedResponse, String reason) {}
}
