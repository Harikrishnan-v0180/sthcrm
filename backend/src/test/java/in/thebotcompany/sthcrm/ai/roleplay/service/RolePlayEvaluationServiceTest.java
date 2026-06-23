package in.thebotcompany.sthcrm.ai.roleplay.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.sthcrm.ai.roleplay.entity.PerformanceBand;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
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
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayEvaluationPublisher;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayEvaluationService;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class RolePlayEvaluationServiceTest {

  @Mock RolePlaySessionRepository sessionRepository;
  @Mock RolePlayTurnRepository turnRepository;
  @Mock RolePlayEvaluationRepository evaluationRepository;
  @Mock RolePlayCategoryScoreRepository categoryScoreRepository;
  @Mock RolePlayEvidenceRepository evidenceRepository;
  @Mock RolePlayComplianceWarningRepository complianceWarningRepository;
  @Mock RolePlayRecommendedResponseRepository recommendedResponseRepository;
  @Mock RolePlayScenarioRepository scenarioRepository;
  @Mock RolePlayPersonaRepository personaRepository;
  @Mock ProjectRepository projectRepository;
  @Mock RolePlayEvaluationPublisher evaluationPublisher;

  RolePlayEvaluationService service;

  @BeforeEach
  void setUp() {
    service = new RolePlayEvaluationService(
        sessionRepository, turnRepository, evaluationRepository,
        categoryScoreRepository, evidenceRepository, complianceWarningRepository,
        recommendedResponseRepository, scenarioRepository, personaRepository,
        projectRepository, evaluationPublisher, new ObjectMapper());
  }

  // ── bandFromScore ────────────────────────────────────────────────────────────

  @Test
  void bandFromScore_excellent() {
    assertThat(RolePlayEvaluationService.bandFromScore(90)).isEqualTo(PerformanceBand.EXCELLENT);
    assertThat(RolePlayEvaluationService.bandFromScore(100)).isEqualTo(PerformanceBand.EXCELLENT);
  }

  @Test
  void bandFromScore_veryGood() {
    assertThat(RolePlayEvaluationService.bandFromScore(80)).isEqualTo(PerformanceBand.VERY_GOOD);
    assertThat(RolePlayEvaluationService.bandFromScore(89)).isEqualTo(PerformanceBand.VERY_GOOD);
  }

  @Test
  void bandFromScore_good() {
    assertThat(RolePlayEvaluationService.bandFromScore(70)).isEqualTo(PerformanceBand.GOOD);
    assertThat(RolePlayEvaluationService.bandFromScore(79)).isEqualTo(PerformanceBand.GOOD);
  }

  @Test
  void bandFromScore_developing() {
    assertThat(RolePlayEvaluationService.bandFromScore(60)).isEqualTo(PerformanceBand.DEVELOPING);
    assertThat(RolePlayEvaluationService.bandFromScore(69)).isEqualTo(PerformanceBand.DEVELOPING);
  }

  @Test
  void bandFromScore_needsImprovement() {
    assertThat(RolePlayEvaluationService.bandFromScore(40)).isEqualTo(PerformanceBand.NEEDS_IMPROVEMENT);
    assertThat(RolePlayEvaluationService.bandFromScore(59)).isEqualTo(PerformanceBand.NEEDS_IMPROVEMENT);
  }

  @Test
  void bandFromScore_criticalCoaching() {
    assertThat(RolePlayEvaluationService.bandFromScore(0)).isEqualTo(PerformanceBand.CRITICAL_COACHING_REQUIRED);
    assertThat(RolePlayEvaluationService.bandFromScore(39)).isEqualTo(PerformanceBand.CRITICAL_COACHING_REQUIRED);
  }

  @Test
  void bandFromScore_boundaries() {
    // Exact boundary: 59 is NEEDS_IMPROVEMENT, 60 is DEVELOPING
    assertThat(RolePlayEvaluationService.bandFromScore(59)).isEqualTo(PerformanceBand.NEEDS_IMPROVEMENT);
    assertThat(RolePlayEvaluationService.bandFromScore(60)).isEqualTo(PerformanceBand.DEVELOPING);
  }

  // ── languageName ─────────────────────────────────────────────────────────────

  @Test
  void languageName_returnsCorrectNames() {
    assertThat(RolePlayEvaluationService.languageName("en-IN")).isEqualTo("English");
    assertThat(RolePlayEvaluationService.languageName("hi-IN")).isEqualTo("Hindi");
    assertThat(RolePlayEvaluationService.languageName("te-IN")).isEqualTo("Telugu");
    assertThat(RolePlayEvaluationService.languageName("ta-IN")).isEqualTo("Tamil");
    assertThat(RolePlayEvaluationService.languageName(null)).isEqualTo("English");
    assertThat(RolePlayEvaluationService.languageName("unknown")).isEqualTo("English");
  }

  // ── buildMetrics ─────────────────────────────────────────────────────────────

  @Test
  void buildMetrics_countsCorrectly() {
    RolePlaySession session = new RolePlaySession();
    session.setStartedAt(Instant.now().minusSeconds(120));
    session.setCompletedAt(Instant.now());

    List<RolePlayTurn> turns = new ArrayList<>();
    turns.add(employeeTurn("Hello, my name is Ravi.", 1));
    turns.add(customerTurn("Hi, I am interested in 2BHK.", 2, CustomerEmotion.CURIOUS, ObjectionType.NONE));
    turns.add(employeeTurn("Great! Can I ask about your budget?", 3));
    turns.add(customerTurn("My budget is tight.", 4, CustomerEmotion.HESITANT, ObjectionType.BUDGET));
    turns.add(employeeTurn("We have flexible payment plans available.", 5));

    List<RolePlayTurn> emp = turns.stream().filter(t -> t.getSpeaker() == Speaker.EMPLOYEE).toList();
    List<RolePlayTurn> cust = turns.stream().filter(t -> t.getSpeaker() == Speaker.CUSTOMER).toList();

    RolePlayEvaluationService.EvalMetrics metrics = service.buildMetrics(session, turns, emp, cust);

    assertThat(metrics.totalTurns()).isEqualTo(5);
    assertThat(metrics.empTurns()).isEqualTo(3);
    assertThat(metrics.custTurns()).isEqualTo(2);
    assertThat(metrics.questionsAsked()).isEqualTo(1); // Only turn 3 has "?"
    assertThat(metrics.objections()).isEqualTo(1);     // Turn 4 has BUDGET objection
    assertThat(metrics.negativeEmotions()).isEqualTo(1); // Turn 4 is HESITANT
    assertThat(metrics.durationSeconds()).isGreaterThan(0);
  }

  @Test
  void buildMetrics_deterministic() {
    RolePlaySession session = new RolePlaySession();
    List<RolePlayTurn> turns = List.of(
        employeeTurn("Hello?", 1),
        customerTurn("Hi.", 2, CustomerEmotion.NEUTRAL, ObjectionType.NONE));
    List<RolePlayTurn> emp = List.of(turns.get(0));
    List<RolePlayTurn> cust = List.of(turns.get(1));

    RolePlayEvaluationService.EvalMetrics m1 = service.buildMetrics(session, turns, emp, cust);
    RolePlayEvaluationService.EvalMetrics m2 = service.buildMetrics(session, turns, emp, cust);

    // Deterministic: same input → same output, no random values
    assertThat(m1.totalTurns()).isEqualTo(m2.totalTurns());
    assertThat(m1.empTurns()).isEqualTo(m2.empTurns());
    assertThat(m1.questionsAsked()).isEqualTo(m2.questionsAsked());
    assertThat(m1.negativeEmotions()).isEqualTo(m2.negativeEmotions());
  }

  // ── INSUFFICIENT_TRANSCRIPT ──────────────────────────────────────────────────

  @Test
  void evaluate_insufficientTranscript_setsFailedStatus() {
    UUID sessionId = UUID.randomUUID();
    UUID tenantId = UUID.randomUUID();

    RolePlaySession session = new RolePlaySession();
    session.setId(sessionId);
    session.setTenantId(tenantId);

    when(evaluationRepository.findBySessionId(sessionId)).thenReturn(Optional.empty());
    when(sessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
    when(turnRepository.findBySessionIdOrderBySequenceNumber(sessionId))
        .thenReturn(List.of(employeeTurn("Hello.", 1))); // Only 1 employee turn

    service.evaluate(sessionId, tenantId);

    verify(evaluationRepository).save(any(RolePlayEvaluation.class));
    verify(sessionRepository, atLeastOnce()).save(session);
    assertThat(session.getEvaluationStatus()).isEqualTo(EvaluationStatus.FAILED);
  }

  @Test
  void evaluate_noGeminiKey_setsFailedStatus() {
    UUID sessionId = UUID.randomUUID();
    UUID tenantId = UUID.randomUUID();

    RolePlaySession session = new RolePlaySession();
    session.setId(sessionId);
    session.setTenantId(tenantId);

    when(evaluationRepository.findBySessionId(sessionId)).thenReturn(Optional.empty());
    when(sessionRepository.findById(sessionId)).thenReturn(Optional.of(session));

    // Enough turns to pass the evidence check
    List<RolePlayTurn> turns = List.of(
        employeeTurn("Hello sir.", 1),
        customerTurn("Hi.", 2, CustomerEmotion.NEUTRAL, ObjectionType.NONE),
        employeeTurn("Can I help?", 3),
        customerTurn("Tell me more.", 4, CustomerEmotion.CURIOUS, ObjectionType.NONE));
    when(turnRepository.findBySessionIdOrderBySequenceNumber(sessionId)).thenReturn(turns);

    // Gemini API key is blank by default (no @Value injection in test)
    service.evaluate(sessionId, tenantId);

    assertThat(session.getEvaluationStatus()).isEqualTo(EvaluationStatus.FAILED);
  }

  @Test
  void evaluate_alreadyCompleted_skipsEvaluation() {
    UUID sessionId = UUID.randomUUID();
    RolePlayEvaluation existing = new RolePlayEvaluation();
    existing.setOverallScore(75);

    when(evaluationRepository.findBySessionId(sessionId)).thenReturn(Optional.of(existing));

    service.evaluate(sessionId, UUID.randomUUID());

    // Should not load session or turns if already completed
    verify(sessionRepository, never()).findById(any());
  }

  // ── Prompt version ───────────────────────────────────────────────────────────

  @Test
  void promptVersion_isV2() {
    assertThat(RolePlayEvaluationService.PROMPT_VERSION).isEqualTo("roleplay-evaluation-v2");
  }

  // ── Rubric max scores ────────────────────────────────────────────────────────

  @Test
  void rubricMax_sumsTo100() {
    int total = RolePlayEvaluationService.RUBRIC_MAX.values().stream().mapToInt(Integer::intValue).sum();
    assertThat(total).isEqualTo(100);
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private RolePlayTurn employeeTurn(String text, int seq) {
    RolePlayTurn t = new RolePlayTurn();
    t.setId(UUID.randomUUID());
    t.setSpeaker(Speaker.EMPLOYEE);
    t.setText(text);
    t.setSequenceNumber(seq);
    return t;
  }

  private RolePlayTurn customerTurn(String text, int seq, CustomerEmotion emotion, ObjectionType obj) {
    RolePlayTurn t = new RolePlayTurn();
    t.setId(UUID.randomUUID());
    t.setSpeaker(Speaker.CUSTOMER);
    t.setText(text);
    t.setSequenceNumber(seq);
    t.setCustomerEmotion(emotion);
    t.setObjectionType(obj);
    return t;
  }
}
