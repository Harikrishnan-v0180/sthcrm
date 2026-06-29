package in.thebotcompany.p2crm.ai.roleplay.builder.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderAnalyseRequest;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderCustomiseRequest;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.AnalysisSummary;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.EmployeeSummary;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.EvidenceDto;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.PreviewDto;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.RecommendationDto;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.SkillScoreDto;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse.WeaknessDto;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.BuilderRunStatus;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlayBuilderRun;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlayDetectedWeakness;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlaySessionRecommendation;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlaySkillSnapshot;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.SkillCategory;
import in.thebotcompany.p2crm.ai.roleplay.builder.entity.WeaknessPriority;
import in.thebotcompany.p2crm.ai.roleplay.builder.repo.RolePlayBuilderRunRepository;
import in.thebotcompany.p2crm.ai.roleplay.builder.repo.RolePlayDetectedWeaknessRepository;
import in.thebotcompany.p2crm.ai.roleplay.builder.repo.RolePlaySessionRecommendationRepository;
import in.thebotcompany.p2crm.ai.roleplay.builder.repo.RolePlaySkillSnapshotRepository;
import in.thebotcompany.p2crm.ai.roleplay.builder.service.EmployeeSkillAnalysisService.AnalysisResult;
import in.thebotcompany.p2crm.ai.roleplay.builder.service.EmployeeSkillAnalysisService.SkillScoreResult;
import in.thebotcompany.p2crm.ai.roleplay.dto.CreateSessionRequest;
import in.thebotcompany.p2crm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayDifficulty;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayPersona;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.p2crm.ai.roleplay.service.RolePlaySessionService;
import in.thebotcompany.p2crm.ai.service.AiException;
import in.thebotcompany.p2crm.auth.service.UserService;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.projects.repo.ProjectRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class RolePlaySessionBuilderService {

  private static final Logger log = LoggerFactory.getLogger(RolePlaySessionBuilderService.class);

  private static final Map<SkillCategory, Double> BUSINESS_IMPACT = Map.of(
      SkillCategory.COMPLIANCE,          1.00,
      SkillCategory.QUALIFICATION,       0.90,
      SkillCategory.OBJECTION_HANDLING,  0.85,
      SkillCategory.PROJECT_KNOWLEDGE,   0.80,
      SkillCategory.FOLLOW_UP,           0.75,
      SkillCategory.LISTENING,           0.70,
      SkillCategory.OPENING,             0.65,
      SkillCategory.COMMUNICATION,       0.60
  );

  private static final Map<SkillCategory, List<String>> SCENARIO_KEYWORDS = Map.of(
      SkillCategory.QUALIFICATION,      List.of("qualification", "enquiry", "discovery"),
      SkillCategory.OBJECTION_HANDLING, List.of("objection", "concern", "price", "budget"),
      SkillCategory.COMPLIANCE,         List.of("compliance", "regulatory"),
      SkillCategory.PROJECT_KNOWLEDGE,  List.of("knowledge", "project", "certification"),
      SkillCategory.FOLLOW_UP,          List.of("closing", "follow", "visit"),
      SkillCategory.OPENING,            List.of("opening", "initial", "introduction"),
      SkillCategory.LISTENING,          List.of("listening", "active"),
      SkillCategory.COMMUNICATION,      List.of("communication", "clarity")
  );

  private final RolePlayBuilderRunRepository builderRunRepo;
  private final RolePlaySkillSnapshotRepository skillSnapshotRepo;
  private final RolePlayDetectedWeaknessRepository detectedWeaknessRepo;
  private final RolePlaySessionRecommendationRepository recommendationRepo;
  private final EmployeeSkillAnalysisService skillAnalysisService;
  private final RolePlayScenarioRepository scenarioRepository;
  private final RolePlayPersonaRepository personaRepository;
  private final RolePlaySessionService sessionService;
  private final UserService userService;
  private final ObjectMapper objectMapper;
  private final TransactionTemplate txWrite;
  private final ProjectRepository projectRepository;

  public RolePlaySessionBuilderService(
      RolePlayBuilderRunRepository builderRunRepo,
      RolePlaySkillSnapshotRepository skillSnapshotRepo,
      RolePlayDetectedWeaknessRepository detectedWeaknessRepo,
      RolePlaySessionRecommendationRepository recommendationRepo,
      EmployeeSkillAnalysisService skillAnalysisService,
      RolePlayScenarioRepository scenarioRepository,
      RolePlayPersonaRepository personaRepository,
      RolePlaySessionService sessionService,
      UserService userService,
      ObjectMapper objectMapper,
      PlatformTransactionManager txMgr,
      ProjectRepository projectRepository) {
    this.builderRunRepo = builderRunRepo;
    this.skillSnapshotRepo = skillSnapshotRepo;
    this.detectedWeaknessRepo = detectedWeaknessRepo;
    this.recommendationRepo = recommendationRepo;
    this.skillAnalysisService = skillAnalysisService;
    this.scenarioRepository = scenarioRepository;
    this.personaRepository = personaRepository;
    this.sessionService = sessionService;
    this.userService = userService;
    this.objectMapper = objectMapper;
    this.txWrite = new TransactionTemplate(txMgr);
    this.projectRepository = projectRepository;
  }

  // ── Self-service /me/* ─────────────────────────────────────────────────────

  public BuilderRunResponse analyseMe(BuilderAnalyseRequest.MeRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return doAnalyse(tenantId, currentUserId, currentUserId, null, request.idempotencyKey());
  }

  @Transactional(readOnly = true)
  public BuilderRunResponse getBuilderRunForMe(UUID builderRunId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    RolePlayBuilderRun run = builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
        .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND));
    assertOwnership(run, currentUserId);
    return buildResponse(run, tenantId);
  }

  public BuilderRunResponse customiseForMe(UUID builderRunId, BuilderCustomiseRequest req, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    RolePlayBuilderRun run = txWrite.execute(status ->
        builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
            .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND)));
    assertOwnership(run, currentUserId);
    return doCustomise(builderRunId, tenantId, req, currentUserId);
  }

  public SessionResponse createSessionForMe(UUID builderRunId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    RolePlayBuilderRun run = txWrite.execute(status ->
        builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
            .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND)));
    assertOwnership(run, currentUserId);
    return doCreateSession(builderRunId, tenantId, currentUserId);
  }

  private void assertOwnership(RolePlayBuilderRun run, UUID currentUserId) {
    if (!run.getEmployeeId().equals(currentUserId)) {
      throw new AiException(
          "Access denied: this builder run belongs to another employee", HttpStatus.FORBIDDEN);
    }
  }

  // ── Manager / admin variants (no ownership restriction) ───────────────────

  public BuilderRunResponse analyse(BuilderAnalyseRequest request, UUID initiatedBy) {
    UUID tenantId = TenantContextHolder.getTenantId();
    UUID employeeId = request.employeeId() != null ? request.employeeId() : initiatedBy;
    return doAnalyse(tenantId, employeeId, initiatedBy, request.projectId(), request.idempotencyKey());
  }

  @Transactional(readOnly = true)
  public BuilderRunResponse getBuilderRun(UUID builderRunId, UUID requestingUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    RolePlayBuilderRun run = builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
        .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND));
    return buildResponse(run, tenantId);
  }

  public BuilderRunResponse customise(UUID builderRunId, BuilderCustomiseRequest req, UUID modifiedBy) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return doCustomise(builderRunId, tenantId, req, modifiedBy);
  }

  public SessionResponse createSession(UUID builderRunId, UUID employeeId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return doCreateSession(builderRunId, tenantId, employeeId);
  }

  // ── Core implementation (no @Transactional — uses explicit txWrite) ────────

  private BuilderRunResponse doAnalyse(
      UUID tenantId, UUID employeeId, UUID initiatedBy, UUID projectId, String idempotencyKey) {

    // Idempotency check
    if (idempotencyKey != null) {
      Optional<RolePlayBuilderRun> existing = txWrite.execute(status ->
          builderRunRepo.findByTenantIdAndEmployeeIdAndIdempotencyKey(
              tenantId, employeeId, idempotencyKey));
      if (existing != null && existing.isPresent()) {
        log.info("[BUILDER] Idempotent replay builderRunId={}", existing.get().getId());
        return buildResponse(existing.get(), tenantId);
      }
    }

    // Create and persist initial builder run
    RolePlayBuilderRun run = txWrite.execute(status -> {
      RolePlayBuilderRun r = new RolePlayBuilderRun();
      r.setTenantId(tenantId);
      r.setEmployeeId(employeeId);
      r.setInitiatedBy(initiatedBy);
      r.setStatus(BuilderRunStatus.ANALYSING);
      r.setIdempotencyKey(idempotencyKey);
      if (projectId != null) r.setSelectedProjectId(projectId);
      return builderRunRepo.save(r);
    });

    if (run == null) {
      throw new AiException("Failed to initialise builder run", HttpStatus.INTERNAL_SERVER_ERROR);
    }

    try {
      // 1. Analyse skills — deterministic, no LLM
      AnalysisResult analysis = skillAnalysisService.analyse(tenantId, employeeId);

      // 2. If no history → generate a beginner baseline recommendation
      final boolean isBaseline = analysis.skillScores().isEmpty();

      // 3. Persist skill snapshots (only when we have data)
      if (!isBaseline) {
        final UUID runId = run.getId();
        final List<SkillScoreResult> scores = analysis.skillScores();
        txWrite.execute(status -> {
          for (SkillScoreResult sr : scores) {
            RolePlaySkillSnapshot snap = new RolePlaySkillSnapshot();
            snap.setBuilderRunId(runId);
            snap.setSkillCategory(sr.skillCategory());
            snap.setScore(sr.score());
            snap.setConfidence(sr.confidence());
            snap.setSourceCount(sr.sourceCount());
            skillSnapshotRepo.save(snap);
          }
          return null;
        });

        // 4. Rank weaknesses and persist top 3
        List<RankedWeakness> ranked = rankWeaknesses(analysis.skillScores());
        final UUID runId2 = run.getId();
        final List<RankedWeakness> rankedFinal = ranked;
        txWrite.execute(status -> {
          for (int i = 0; i < Math.min(3, rankedFinal.size()); i++) {
            RankedWeakness rw = rankedFinal.get(i);
            RolePlayDetectedWeakness w = new RolePlayDetectedWeakness();
            w.setBuilderRunId(runId2);
            w.setSkillCategory(rw.category());
            w.setPriority(rw.priority());
            w.setPriorityScore(rw.priorityScore());
            w.setSkillScore(rw.score());
            w.setBusinessImpact(rw.businessImpact());
            w.setComplianceRisk(rw.category() == SkillCategory.COMPLIANCE
                ? new BigDecimal("1.000") : BigDecimal.ZERO);
            w.setEvidenceJson(toJson(rw.evidence()));
            w.setRank(i + 1);
            detectedWeaknessRepo.save(w);
          }
          return null;
        });

        // 5. Build recommendation from top weakness
        RankedWeakness primary = ranked.get(0);
        final RolePlaySessionRecommendation rec = buildRecommendation(run, primary, analysis, projectId, tenantId);
        txWrite.execute(status -> {
          recommendationRepo.save(rec);
          return null;
        });
      } else {
        // Baseline: no prior sessions — create a BEGINNER recommendation covering all skills
        log.info("[BUILDER] No session history for employee={}, generating baseline", employeeId);
        final RolePlaySessionRecommendation baselineRec = buildBaselineRecommendation(run, projectId, tenantId);
        txWrite.execute(status -> {
          recommendationRepo.save(baselineRec);
          return null;
        });
      }

      // 6. Mark run as ready
      final UUID runId = run.getId();
      final BigDecimal confidence = analysis.confidence();
      txWrite.execute(status -> {
        builderRunRepo.findById(runId).ifPresent(r -> {
          r.setStatus(BuilderRunStatus.SESSION_READY);
          r.setAnalysisConfidence(confidence);
          r.setCompletedAt(Instant.now());
          builderRunRepo.save(r);
        });
        return null;
      });

      // Reload the saved run
      RolePlayBuilderRun savedRun = txWrite.execute(status ->
          builderRunRepo.findByIdAndTenantId(runId, tenantId).orElse(run));
      if (savedRun == null) savedRun = run;

      log.info("[BUILDER] Analysis complete runId={} employee={} baseline={}",
          run.getId(), employeeId, isBaseline);
      return buildResponse(savedRun, tenantId);

    } catch (AiException ae) {
      markFailed(run.getId(), tenantId);
      throw ae;
    } catch (Exception ex) {
      log.error("[BUILDER] Analysis failed runId={}: {}", run.getId(), ex.getMessage(), ex);
      markFailed(run.getId(), tenantId);
      throw new AiException("Session Builder analysis failed: " + ex.getMessage(),
          HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  private void markFailed(UUID runId, UUID tenantId) {
    try {
      txWrite.execute(status -> {
        builderRunRepo.findByIdAndTenantId(runId, tenantId).ifPresent(r -> {
          r.setStatus(BuilderRunStatus.FAILED);
          builderRunRepo.save(r);
        });
        return null;
      });
    } catch (Exception e) {
      log.warn("[BUILDER] Could not mark run {} as FAILED: {}", runId, e.getMessage());
    }
  }

  private BuilderRunResponse doCustomise(
      UUID builderRunId, UUID tenantId, BuilderCustomiseRequest req, UUID modifiedBy) {
    return txWrite.execute(status -> {
      RolePlayBuilderRun run = builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
          .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND));
      RolePlaySessionRecommendation rec = recommendationRepo.findByBuilderRunId(builderRunId)
          .orElseThrow(() -> new AiException("Recommendation not found", HttpStatus.NOT_FOUND));

      if (req.projectId() != null)  { run.setSelectedProjectId(req.projectId()); rec.setProjectId(req.projectId()); }
      if (req.scenarioId() != null) {
        rec.setScenarioId(req.scenarioId());
        scenarioRepository.findById(req.scenarioId()).ifPresent(s -> rec.setScenarioName(s.getName()));
      }
      if (req.personaId() != null) {
        rec.setPersonaId(req.personaId());
        personaRepository.findById(req.personaId()).ifPresent(p -> rec.setPersonaName(p.getName()));
      }
      if (req.difficulty() != null)            rec.setDifficulty(req.difficulty());
      if (req.languageCode() != null)          rec.setLanguageCode(req.languageCode());
      if (req.avatarGender() != null)          rec.setAvatarGender(req.avatarGender());
      if (req.conversationStartMode() != null) rec.setConversationStartMode(req.conversationStartMode());
      if (req.durationSeconds() != null)       rec.setDurationSeconds(req.durationSeconds());
      if (req.targetScore() != null)           rec.setTargetScore(req.targetScore());
      if (req.focusAreas() != null)            rec.setFocusAreasJson(toJson(req.focusAreas()));
      rec.setModifiedBy(modifiedBy);

      recommendationRepo.save(rec);
      builderRunRepo.save(run);
      return buildResponse(run, tenantId);
    });
  }

  private SessionResponse doCreateSession(UUID builderRunId, UUID tenantId, UUID employeeId) {
    return txWrite.execute(status -> {
      RolePlayBuilderRun run = builderRunRepo.findByIdAndTenantId(builderRunId, tenantId)
          .orElseThrow(() -> new AiException("Builder run not found", HttpStatus.NOT_FOUND));

      if (run.getCreatedSessionId() != null) {
        return sessionService.getSessionForTenant(run.getCreatedSessionId());
      }

      RolePlaySessionRecommendation rec = recommendationRepo.findByBuilderRunId(builderRunId)
          .orElseThrow(() -> new AiException("Recommendation not found", HttpStatus.NOT_FOUND));

      if (rec.getScenarioId() == null || rec.getPersonaId() == null) {
        throw new AiException(
            "Recommendation is incomplete — scenario or persona missing. Please customise the session first.",
            HttpStatus.UNPROCESSABLE_ENTITY);
      }

      UUID pId = rec.getProjectId() != null ? rec.getProjectId() : run.getSelectedProjectId();
      if (pId == null) {
        var projects = projectRepository.findAllByTenantIdAndOptionalStatus(
            tenantId, null, false, PageRequest.of(0, 1));
        if (projects.hasContent()) {
          pId = projects.getContent().get(0).getId();
        }
      }
      if (pId == null) {
        throw new AiException(
            "No active project found for this tenant. Please add a project before creating a session.",
            HttpStatus.UNPROCESSABLE_ENTITY);
      }

      CreateSessionRequest sessionReq = new CreateSessionRequest(
          pId,
          rec.getScenarioId(),
          rec.getPersonaId(),
          RolePlayDifficulty.valueOf(rec.getDifficulty()),
          rec.getLanguageCode(),
          in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender.valueOf(rec.getAvatarGender()),
          in.thebotcompany.p2crm.ai.roleplay.entity.ConversationStartMode.valueOf(rec.getConversationStartMode()),
          rec.getDurationSeconds());

      run.setStatus(BuilderRunStatus.CREATING_SESSION);
      builderRunRepo.save(run);

      SessionResponse session = sessionService.createSession(sessionReq, employeeId);

      run.setCreatedSessionId(session.id());
      run.setStatus(BuilderRunStatus.SESSION_CREATED);
      builderRunRepo.save(run);

      log.info("[BUILDER] Session created runId={} sessionId={}", builderRunId, session.id());
      return session;
    });
  }

  // ── Recommendation builders ────────────────────────────────────────────────

  private record RankedWeakness(
      SkillCategory category,
      BigDecimal score,
      WeaknessPriority priority,
      BigDecimal priorityScore,
      BigDecimal businessImpact,
      List<String> evidence) {}

  private List<RankedWeakness> rankWeaknesses(List<SkillScoreResult> skillScores) {
    return skillScores.stream()
        .map(sr -> {
          double impact = BUSINESS_IMPACT.getOrDefault(sr.skillCategory(), 0.5);
          double gap = 100.0 - sr.score().doubleValue();
          double ps = gap * impact * sr.confidence().doubleValue();
          WeaknessPriority priority = gap > 60 ? WeaknessPriority.CRITICAL
              : gap > 40 ? WeaknessPriority.HIGH
              : gap > 25 ? WeaknessPriority.MEDIUM : WeaknessPriority.LOW;
          return new RankedWeakness(
              sr.skillCategory(),
              sr.score(),
              priority,
              BigDecimal.valueOf(ps).setScale(2, RoundingMode.HALF_UP),
              BigDecimal.valueOf(impact).setScale(3, RoundingMode.HALF_UP),
              List.of(sr.evidenceSummary()));
        })
        .sorted(Comparator.comparingDouble(rw -> -rw.priorityScore().doubleValue()))
        .toList();
  }

  private RolePlaySessionRecommendation buildRecommendation(
      RolePlayBuilderRun run, RankedWeakness primary, AnalysisResult analysis,
      UUID requestedProjectId, UUID tenantId) {

    RolePlaySessionRecommendation rec = new RolePlaySessionRecommendation();
    rec.setBuilderRunId(run.getId());
    rec.setPrimaryWeaknessCategory(primary.category().name());

    UUID projectId = requestedProjectId != null ? requestedProjectId : run.getSelectedProjectId();
    rec.setProjectId(projectId);

    List<RolePlayScenario> allScenarios = scenarioRepository.findAllForTenant(tenantId);
    RolePlayScenario scenario = findBestScenario(primary.category(), allScenarios);
    if (scenario != null) {
      rec.setScenarioId(scenario.getId());
      rec.setScenarioName(scenario.getName());
    } else if (!allScenarios.isEmpty()) {
      rec.setScenarioId(allScenarios.get(0).getId());
      rec.setScenarioName(allScenarios.get(0).getName());
    }

    List<RolePlayPersona> personas = personaRepository.findAllForTenant(tenantId);
    if (!personas.isEmpty()) {
      rec.setPersonaId(personas.get(0).getId());
      rec.setPersonaName(personas.get(0).getName());
    }

    double score = primary.score().doubleValue();
    String difficulty = score < 40 ? "BEGINNER" : score < 60 ? "INTERMEDIATE" : score < 75 ? "ADVANCED" : "INTERMEDIATE";
    rec.setDifficulty(difficulty);

    int targetScore = switch (difficulty) {
      case "BEGINNER"     -> 65;
      case "INTERMEDIATE" -> 75;
      case "ADVANCED"     -> 80;
      default             -> 75;
    };
    if (primary.category() == SkillCategory.COMPLIANCE) {
      targetScore = 90;
      rec.setRequiredComplianceScore(85);
    }
    rec.setTargetScore(targetScore);
    rec.setDurationSeconds(difficulty.equals("BEGINNER") ? 600 : difficulty.equals("INTERMEDIATE") ? 720 : 900);
    rec.setFocusAreasJson(toJson(List.of(primary.category().name())));

    rec.setPreviewJson(toJson(Map.of(
        "customerOpening", buildCustomerOpening(primary.category()),
        "expectedObjections", 3,
        "keyChallenges", buildKeyChallenges(primary.category()),
        "successCriteria", buildSuccessCriteria(primary.category()))));

    rec.setExplanationJson(toJson(List.of(
        Map.of("title", "Lowest Scoring Area",
            "evidenceSummary", primary.category().name().replace('_', ' ') +
                " scored " + primary.score().intValue() + "/100.",
            "impact", "HIGH"),
        Map.of("title", "High Business Impact",
            "evidenceSummary", "This skill directly affects lead qualification and conversion.",
            "impact", "HIGH"),
        Map.of("title", "Evidence from Role-Plays",
            "evidenceSummary", "Analysis based on " + analysis.processedSessions() +
                " recent completed session" + (analysis.processedSessions() == 1 ? "" : "s") + ".",
            "impact", "MEDIUM"))));

    return rec;
  }

  private RolePlaySessionRecommendation buildBaselineRecommendation(
      RolePlayBuilderRun run, UUID requestedProjectId, UUID tenantId) {
    RolePlaySessionRecommendation rec = new RolePlaySessionRecommendation();
    rec.setBuilderRunId(run.getId());
    rec.setPrimaryWeaknessCategory("OPENING");
    rec.setProjectId(requestedProjectId != null ? requestedProjectId : run.getSelectedProjectId());

    List<RolePlayScenario> allScenarios = scenarioRepository.findAllForTenant(tenantId);
    if (!allScenarios.isEmpty()) {
      rec.setScenarioId(allScenarios.get(0).getId());
      rec.setScenarioName(allScenarios.get(0).getName());
    }

    List<RolePlayPersona> personas = personaRepository.findAllForTenant(tenantId);
    if (!personas.isEmpty()) {
      rec.setPersonaId(personas.get(0).getId());
      rec.setPersonaName(personas.get(0).getName());
    }

    rec.setDifficulty("BEGINNER");
    rec.setTargetScore(65);
    rec.setDurationSeconds(600);
    rec.setFocusAreasJson(toJson(List.of(
        "OPENING", "QUALIFICATION", "LISTENING", "COMMUNICATION")));

    rec.setPreviewJson(toJson(Map.of(
        "customerOpening", "Hello, I saw your advertisement. Tell me more about this project.",
        "expectedObjections", 2,
        "keyChallenges", List.of("Building rapport", "Asking discovery questions", "Maintaining clarity"),
        "successCriteria", List.of("Complete a structured opening", "Ask at least 3 discovery questions",
            "Identify the customer's core need"))));

    rec.setExplanationJson(toJson(List.of(
        Map.of("title", "Baseline Assessment",
            "evidenceSummary", "No prior role-play sessions found. Starting with a beginner foundation session.",
            "impact", "HIGH"),
        Map.of("title", "Core Skills First",
            "evidenceSummary", "Opening, qualification, listening, and communication are covered to establish a baseline.",
            "impact", "MEDIUM"))));

    return rec;
  }

  // ── Scenario / persona helpers ─────────────────────────────────────────────

  private RolePlayScenario findBestScenario(SkillCategory category, List<RolePlayScenario> scenarios) {
    List<String> keywords = SCENARIO_KEYWORDS.getOrDefault(category, List.of());
    for (String kw : keywords) {
      for (RolePlayScenario s : scenarios) {
        if (s.getName().toLowerCase().contains(kw)) return s;
      }
    }
    return null;
  }

  private String buildCustomerOpening(SkillCategory cat) {
    return switch (cat) {
      case QUALIFICATION      -> "I'm interested in this project. Can you tell me more?";
      case OBJECTION_HANDLING -> "This project looks good, but it seems above our budget.";
      case PROJECT_KNOWLEDGE  -> "What makes this project different from others in the area?";
      case COMPLIANCE         -> "I've heard some projects have issues with approvals. What about this one?";
      case FOLLOW_UP          -> "We visited the site last week. What would be the next steps?";
      case OPENING            -> "Hello, I saw your advertisement. I'm interested.";
      default                 -> "I'd like to know more about this property.";
    };
  }

  private List<String> buildKeyChallenges(SkillCategory cat) {
    return switch (cat) {
      case QUALIFICATION      -> List.of("Budget discovery", "Timeline", "Decision maker");
      case OBJECTION_HANDLING -> List.of("Price", "Value", "Timing");
      case PROJECT_KNOWLEDGE  -> List.of("Project details", "Approvals", "Amenities");
      case COMPLIANCE         -> List.of("Regulatory compliance", "Documentation", "Commitments");
      case FOLLOW_UP          -> List.of("Next-step commitment", "Closing", "Urgency");
      default                 -> List.of("Communication", "Listening", "Rapport");
    };
  }

  private List<String> buildSuccessCriteria(SkillCategory cat) {
    return switch (cat) {
      case QUALIFICATION      -> List.of("Ask for budget range", "Identify decision maker", "Establish timeline");
      case OBJECTION_HANDLING -> List.of("Acknowledge concern", "Provide value context", "Close for a next step");
      case PROJECT_KNOWLEDGE  -> List.of("Use approved project facts only", "No unsupported claims");
      case COMPLIANCE         -> List.of("No unapproved commitments", "Correct regulatory information");
      case FOLLOW_UP          -> List.of("Agree a clear next step", "Confirm visit outcome");
      default                 -> List.of("Maintain rapport", "Active listening", "Clear communication");
    };
  }

  // ── Response builder ───────────────────────────────────────────────────────

  @Transactional(readOnly = true)
  public BuilderRunResponse buildResponse(RolePlayBuilderRun run, UUID tenantId) {
    List<RolePlaySkillSnapshot> snapshots = skillSnapshotRepo.findByBuilderRunIdOrderByScore(run.getId());
    List<RolePlayDetectedWeakness> weaknesses = detectedWeaknessRepo.findByBuilderRunIdOrderByRankAsc(run.getId());
    Optional<RolePlaySessionRecommendation> recOpt = recommendationRepo.findByBuilderRunId(run.getId());

    String employeeName = "Employee";
    String employeeRole = "";
    try {
      var user = userService.getUser(run.getEmployeeId());
      if (user != null) {
        employeeName = user.fullName();
        employeeRole = user.role() != null ? user.role().name() : "";
      }
    } catch (Exception ignored) {}

    EmployeeSummary empSummary = new EmployeeSummary(run.getEmployeeId(), employeeName, employeeRole);

    List<SkillScoreDto> skillScoreDtos = snapshots.stream()
        .map(s -> new SkillScoreDto(
            s.getSkillCategory().name(),
            s.getScore().doubleValue(),
            s.getConfidence().doubleValue(),
            s.getSourceCount()))
        .toList();

    double overallScore = skillScoreDtos.isEmpty() ? 0.0
        : skillScoreDtos.stream().mapToDouble(SkillScoreDto::score).average().orElse(0.0);

    AnalysisSummary analysis = new AnalysisSummary(
        Math.round(overallScore * 10.0) / 10.0,
        run.getAnalysisConfidence() != null ? run.getAnalysisConfidence().doubleValue() : 0.0,
        snapshots.size(),
        snapshots.size(),
        skillScoreDtos);

    List<WeaknessDto> weaknessDtos = weaknesses.stream()
        .map(w -> new WeaknessDto(
            w.getSkillCategory().name(),
            w.getPriority().name(),
            w.getSkillScore().doubleValue(),
            w.getBusinessImpact().doubleValue(),
            parseStringList(w.getEvidenceJson()),
            w.getRank()))
        .toList();

    RecommendationDto recDto = recOpt.map(rec -> new RecommendationDto(
        rec.getScenarioId(), rec.getScenarioName(),
        rec.getPersonaId(), rec.getPersonaName(),
        rec.getDifficulty(),
        rec.getProjectId(), null,
        rec.getTargetScore(), rec.getDurationSeconds(),
        parseStringList(rec.getFocusAreasJson()),
        rec.getLanguageCode(), rec.getAvatarGender(),
        rec.getConversationStartMode())).orElse(null);

    List<EvidenceDto> explanationDtos = recOpt.map(rec -> {
      List<Map<String, String>> raw = parseMapList(rec.getExplanationJson());
      return raw.stream()
          .map(m -> new EvidenceDto(m.get("title"), m.get("evidenceSummary"), m.get("impact")))
          .toList();
    }).orElse(List.of());

    PreviewDto previewDto = recOpt.flatMap(rec -> {
      if (rec.getPreviewJson() == null) return Optional.empty();
      try {
        @SuppressWarnings("unchecked")
        Map<String, Object> m = objectMapper.readValue(rec.getPreviewJson(), Map.class);
        return Optional.of(new PreviewDto(
            (String) m.getOrDefault("customerOpening", ""),
            ((Number) m.getOrDefault("expectedObjections", 3)).intValue(),
            castStringList(m.get("keyChallenges")),
            castStringList(m.get("successCriteria"))));
      } catch (Exception e) { return Optional.empty(); }
    }).orElse(null);

    return new BuilderRunResponse(
        run.getId(), run.getStatus().name(),
        empSummary, analysis, weaknessDtos, recDto, explanationDtos, previewDto);
  }

  @SuppressWarnings("unchecked")
  private List<String> parseStringList(String json) {
    if (json == null) return List.of();
    try { return objectMapper.readValue(json, List.class); } catch (Exception e) { return List.of(); }
  }

  @SuppressWarnings("unchecked")
  private List<Map<String, String>> parseMapList(String json) {
    if (json == null) return List.of();
    try { return objectMapper.readValue(json, List.class); } catch (Exception e) { return List.of(); }
  }

  @SuppressWarnings("unchecked")
  private List<String> castStringList(Object o) {
    if (o instanceof List<?> l) return l.stream().map(Object::toString).toList();
    return List.of();
  }

  private String toJson(Object obj) {
    try { return objectMapper.writeValueAsString(obj); } catch (Exception e) { return "[]"; }
  }
}
