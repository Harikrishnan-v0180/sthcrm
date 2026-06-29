package in.thebotcompany.p2crm.ai.roleplay.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachStage;
import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.p2crm.ai.roleplay.entity.PerformanceBand;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayDifficulty;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachIntentClassifier.Classification;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachIntentClassifier.Intent;
import in.thebotcompany.p2crm.ai.roleplay.service.EmployeeUnderstandingClassifier.Understanding;
import in.thebotcompany.p2crm.ai.roleplay.service.WeakTurnDetectionService.WeakTurn;
import in.thebotcompany.p2crm.projects.entity.Project;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CoachPromptBuilderTest {

  private CoachPromptBuilder promptBuilder;

  @Mock private RolePlaySession session;
  @Mock private Project project;
  @Mock private RolePlayEvaluation evaluation;

  private static final Classification EMPLOYEE_REFLECTION =
      new Classification(Intent.EMPLOYEE_REFLECTION, null);

  @BeforeEach
  void setUp() {
    promptBuilder = new CoachPromptBuilder(new ObjectMapper());

    when(session.getDifficulty()).thenReturn(RolePlayDifficulty.INTERMEDIATE);
    when(session.getLanguageCode()).thenReturn("en-IN");
    when(project.getName()).thenReturn("Test Project");
    when(project.getSalesKnowledge()).thenReturn("Approved pricing: 2BHK ₹75L.");
    when(evaluation.getOverallScore()).thenReturn(65);
    when(evaluation.getPerformanceBand()).thenReturn(PerformanceBand.AVERAGE);
    when(evaluation.getComplianceStatus()).thenReturn("PASS");
  }

  // ── Reflection count enforcement ────────────────────────────────────────────

  @Test
  void reflectionCount2_injectsMaximumReflectionsReachedWarning() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What is the price?", "I think around 80 lakhs.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I tried to remember.", 2,
        Understanding.DOES_NOT_UNDERSTAND, weakTurn);

    assertThat(content).contains("MAXIMUM_REFLECTIONS_REACHED");
    assertThat(content).contains("nextStage=DIAGNOSIS");
  }

  @Test
  void reflectionCount0_doesNotInjectMaximumWarning() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What is the price?", "I think around 80 lakhs.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I am not sure.", 0,
        Understanding.DOES_NOT_UNDERSTAND, weakTurn);

    assertThat(content).doesNotContain("MAXIMUM_REFLECTIONS_REACHED");
    assertThat(content).contains("REFLECTION QUESTIONS ASKED SO FAR: 0");
  }

  @Test
  void reflectionCount1_showsLastAllowedWarning() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What is the price?", "Around 80.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I am still confused.", 1,
        Understanding.DOES_NOT_UNDERSTAND, weakTurn);

    assertThat(content).contains("last allowed reflection question");
  }

  // ── Understanding classification injected in REFLECTION stage ───────────────

  @Test
  void understandsMistake_reflectionStage_advancesToDiagnosis() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.OBJECTION_HANDLING, 5,
        "What about payment?", "I was not sure.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I see my mistake now, I should have asked.", 0,
        Understanding.UNDERSTANDS_MISTAKE, weakTurn);

    assertThat(content).contains("EMPLOYEE UNDERSTANDING CLASSIFICATION: UNDERSTANDS_MISTAKE");
    assertThat(content).contains("nextStage=DIAGNOSIS");
    assertThat(content).doesNotContain("ask another reflection question");
  }

  @Test
  void lacksProjectKnowledge_reflectionStage_jumpToGuidance() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "How much does a 2BHK cost?", "I think 90 lakhs.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I didn't know the price.", 0,
        Understanding.LACKS_PROJECT_KNOWLEDGE, weakTurn);

    assertThat(content).contains("EMPLOYEE UNDERSTANDING CLASSIFICATION: LACKS_PROJECT_KNOWLEDGE");
    assertThat(content).contains("nextStage=GUIDANCE");
  }

  @Test
  void madeAnAssumption_reflectionStage_movesToGuidance() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What are the EMI options?", "I assumed it was standard.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I estimated based on past projects.", 0,
        Understanding.MADE_AN_ASSUMPTION, weakTurn);

    assertThat(content).contains("nextStage=GUIDANCE");
    assertThat(content).contains("never estimate");
  }

  @Test
  void lacksCommunicationClarity_reflectionStage_asksClarityQuestion() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.COMMUNICATION_CLARITY, 4,
        "Can you explain the floor plan?", "I couldn't explain properly.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I couldn't explain the floor plan.", 0,
        Understanding.LACKS_COMMUNICATION_CLARITY, weakTurn);

    assertThat(content).contains("EMPLOYEE UNDERSTANDING CLASSIFICATION: LACKS_COMMUNICATION_CLARITY");
    assertThat(content).contains("nextStage=DIAGNOSIS");
    assertThat(content).contains("Which part was difficult to explain");
  }

  @Test
  void lacksConfidence_reflectionStage_asksPressureSourceQuestion() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.OBJECTION_HANDLING, 5,
        "Why should I trust you?", "I panicked.");

    String content = buildUserContent(
        CoachStage.REFLECTION, "I was nervous.", 0,
        Understanding.LACKS_CONFIDENCE, weakTurn);

    assertThat(content).contains("nextStage=DIAGNOSIS");
    assertThat(content).containsAnyOf("tone", "pressure", "confidence");
  }

  // ── Understanding classification only injected for relevant stages ───────────

  @Test
  void understandingNotInjectedForGuidanceStage() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.COMMUNICATION_CLARITY, 4,
        "Can you explain?", "I struggled.");

    String content = buildUserContent(
        CoachStage.GUIDANCE, "Okay, I understand now.", 0,
        Understanding.UNDERSTANDS_MISTAKE, weakTurn);

    assertThat(content).doesNotContain("EMPLOYEE UNDERSTANDING CLASSIFICATION");
  }

  // ── Questions already asked section ─────────────────────────────────────────

  @Test
  void askedQuestions_injectsDoNotRepeatSection() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What is the price?", "I don't know.");

    String content = buildUserContentWithAskedQuestions(
        CoachStage.REFLECTION, "I am not sure.", 0,
        Understanding.DOES_NOT_UNDERSTAND, weakTurn,
        List.of("What was missing in your answer?"));

    assertThat(content).contains("QUESTIONS ALREADY ASKED");
    assertThat(content).contains("What was missing in your answer?");
    assertThat(content).contains("DIFFERENT content");
  }

  @Test
  void noAskedQuestions_doesNotInjectDoNotRepeatSection() {
    WeakTurn weakTurn = makeWeakTurn(EvaluationCategory.PROJECT_KNOWLEDGE, 3,
        "What is the price?", "I don't know.");

    String content = buildUserContentWithAskedQuestions(
        CoachStage.REFLECTION, "I am not sure.", 0,
        Understanding.DOES_NOT_UNDERSTAND, weakTurn,
        List.of());

    assertThat(content).doesNotContain("QUESTIONS ALREADY ASKED");
  }

  // ── System prompt ────────────────────────────────────────────────────────────

  @Test
  void systemPrompt_containsAllCriticalPrinciples() {
    String systemPrompt = promptBuilder.buildSystemPrompt("en-IN");

    assertThat(systemPrompt).contains("MAXIMUM_REFLECTIONS_REACHED");
    assertThat(systemPrompt).contains("EMPLOYEE UNDERSTANDING CLASSIFICATION");
    assertThat(systemPrompt).contains("banned fallback phrase");
    assertThat(systemPrompt).contains("nextStage=COMPLETED unless currentStage=NEXT_ACTION");
  }

  @Test
  void systemPrompt_containsAllEmployeeUnderstandingEnumValues() {
    String systemPrompt = promptBuilder.buildSystemPrompt("en-IN");

    assertThat(systemPrompt).contains("LACKS_PROJECT_KNOWLEDGE");
    assertThat(systemPrompt).contains("LACKS_COMMUNICATION_CLARITY");
    assertThat(systemPrompt).contains("MADE_AN_ASSUMPTION");
    assertThat(systemPrompt).contains("LACKS_CONFIDENCE");
    assertThat(systemPrompt).contains("DISAGREES_WITH_FEEDBACK");
    assertThat(systemPrompt).contains("READY_TO_RETRY");
    assertThat(systemPrompt).contains("UNRELATED_OR_UNCLEAR");
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private String buildUserContent(
      CoachStage stage, String employeeMsg, int reflectionCount,
      Understanding understanding, WeakTurn weakTurn) {
    return buildUserContentWithAskedQuestions(
        stage, employeeMsg, reflectionCount, understanding, weakTurn, List.of());
  }

  private String buildUserContentWithAskedQuestions(
      CoachStage stage, String employeeMsg, int reflectionCount,
      Understanding understanding, WeakTurn weakTurn, List<String> askedQuestions) {
    return promptBuilder.buildUserContent(
        session, project, null, null,
        evaluation, List.of(), List.of(),
        weakTurn, List.of(),
        employeeMsg, false, stage,
        askedQuestions, EMPLOYEE_REFLECTION, null,
        reflectionCount, understanding);
  }

  private static WeakTurn makeWeakTurn(
      EvaluationCategory category, int seq, String customerQ, String empResponse) {
    // WeakTurn record: (turnId, turnSequence, customerQuestion, employeeResponse,
    //                   category, originalScore, maximumScore, scorePercent, issues,
    //                   coachingRecommendation, priority)
    return new WeakTurn(
        UUID.randomUUID(), seq,
        customerQ, empResponse,
        category,
        2, 15, 13,
        List.of("Did not use approved data"),
        "Verify before answering.",
        1);
  }
}
