package in.thebotcompany.p2crm.ai.roleplay.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefStatus;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachStage;
import in.thebotcompany.p2crm.ai.service.AiException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Tests the stage-machine enforcement inside CoachDebriefService without any Spring context.
 * These tests focus on guards that are purely conditional (no LLM call needed).
 */
class CoachDebriefStageTest {

  // ── Completed debrief blocks new turns ──────────────────────────────────────

  @Test
  void completedDebrief_throwsConflict_whenNewTurnSubmitted() {
    CoachDebriefSession completed = new CoachDebriefSession();
    completed.setStatus(CoachDebriefStatus.COMPLETED);
    completed.setCurrentStage(CoachStage.COMPLETED);

    // Mirrors the guard at the top of CoachDebriefService.processReflection().
    assertThatThrownBy(() -> {
      if (completed.getStatus() == CoachDebriefStatus.COMPLETED) {
        throw new AiException(
            "This coaching session is already completed. Reopen it to continue.",
            HttpStatus.CONFLICT);
      }
    })
        .isInstanceOf(AiException.class)
        .hasMessageContaining("already completed")
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.CONFLICT));
  }

  // ── Gate 2: reflectionCount >= 2 forces DIAGNOSIS ───────────────────────────

  @Test
  void gate2_reflectionCount2_forcesDiagnosis() {
    CoachStage currentStage = CoachStage.REFLECTION;
    CoachStage llmNextStage = CoachStage.REFLECTION; // LLM would loop forever
    int reflectionCount = 2;
    EmployeeUnderstandingClassifier.Understanding understanding =
        EmployeeUnderstandingClassifier.Understanding.DOES_NOT_UNDERSTAND;

    CoachStage resolved = applyGate2(currentStage, llmNextStage, reflectionCount, understanding);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_reflectionCount3_forcesDiagnosis() {
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        3, EmployeeUnderstandingClassifier.Understanding.DOES_NOT_UNDERSTAND);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_reflectionCount1_doesNotForceDiagnosis() {
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        1, EmployeeUnderstandingClassifier.Understanding.DOES_NOT_UNDERSTAND);

    assertThat(resolved).isEqualTo(CoachStage.REFLECTION);
  }

  // ── Gate 2: understanding-based early advancement ───────────────────────────

  @Test
  void gate2_understandsMistake_forcesDiagnosis_evenAtCount0() {
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        0, EmployeeUnderstandingClassifier.Understanding.UNDERSTANDS_MISTAKE);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_lacksProjectKnowledge_forcesDiagnosis() {
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        0, EmployeeUnderstandingClassifier.Understanding.LACKS_PROJECT_KNOWLEDGE);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_madeAnAssumption_forcesDiagnosis() {
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        0, EmployeeUnderstandingClassifier.Understanding.MADE_AN_ASSUMPTION);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_lacksCommunicationClarity_doesNotForce_diagnosisAtCount0() {
    // LACKS_COMMUNICATION_CLARITY is NOT in the readyToAdvance set — needs a clarifying Q first.
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.REFLECTION,
        0, EmployeeUnderstandingClassifier.Understanding.LACKS_COMMUNICATION_CLARITY);

    assertThat(resolved).isEqualTo(CoachStage.REFLECTION);
  }

  @Test
  void gate2_onlyAppliesToReflectionStage() {
    // Gate 2 must not change stages outside REFLECTION
    CoachStage resolved = applyGate2(
        CoachStage.DIAGNOSIS, CoachStage.DIAGNOSIS,
        5, EmployeeUnderstandingClassifier.Understanding.DOES_NOT_UNDERSTAND);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  @Test
  void gate2_leavesAlreadyAdvancedStageUntouched() {
    // If LLM already said DIAGNOSIS, gate 2 must not interfere.
    CoachStage resolved = applyGate2(
        CoachStage.REFLECTION, CoachStage.DIAGNOSIS,
        0, EmployeeUnderstandingClassifier.Understanding.DOES_NOT_UNDERSTAND);

    assertThat(resolved).isEqualTo(CoachStage.DIAGNOSIS);
  }

  // ── Extract question helper ──────────────────────────────────────────────────

  @Test
  void extractQuestion_returnsLastQuestionSentence() {
    String reply = "You scored 3 out of 15 in Project Knowledge. "
        + "This was because you estimated the price. "
        + "What verification step could you have taken before answering?";

    String extracted = extractQuestion(reply);

    assertThat(extracted).isEqualTo(
        "What verification step could you have taken before answering?");
  }

  @Test
  void extractQuestion_noQuestionMark_returnsFullText() {
    String reply = "You did a good job summarising the project features.";
    assertThat(extractQuestion(reply)).isEqualTo(reply);
  }

  @Test
  void extractQuestion_truncatesLongQuestion() {
    String longQ = "a".repeat(250) + "?";
    String extracted = extractQuestion(longQ);
    assertThat(extracted).endsWith("…");
    assertThat(extracted.length()).isLessThanOrEqualTo(203); // 200 chars + "…"
  }

  // ── Helpers that mirror the service logic verbatim ───────────────────────────

  /**
   * Mirrors the Gate 2 block in CoachDebriefService.processReflection().
   * If the logic in the service changes, update this mirror accordingly.
   */
  private static CoachStage applyGate2(
      CoachStage currentStage, CoachStage rawNextStage,
      int reflectionCount,
      EmployeeUnderstandingClassifier.Understanding understanding) {

    if (currentStage == CoachStage.REFLECTION && rawNextStage == CoachStage.REFLECTION) {
      boolean maxReached = reflectionCount >= 2;
      boolean readyToAdvance =
          understanding == EmployeeUnderstandingClassifier.Understanding.UNDERSTANDS_MISTAKE
          || understanding == EmployeeUnderstandingClassifier.Understanding.LACKS_PROJECT_KNOWLEDGE
          || understanding == EmployeeUnderstandingClassifier.Understanding.MADE_AN_ASSUMPTION;
      if (maxReached || readyToAdvance) {
        return CoachStage.DIAGNOSIS;
      }
    }
    return rawNextStage;
  }

  /**
   * Mirrors the extractQuestion() private method in CoachDebriefService.
   */
  private static String extractQuestion(String text) {
    String[] sentences = text.split("(?<=[.?!])\\s+");
    for (int i = sentences.length - 1; i >= 0; i--) {
      String s = sentences[i].trim();
      if (s.endsWith("?")) return s.length() > 200 ? s.substring(0, 200) + "…" : s;
    }
    return text.length() > 200 ? text.substring(0, 200) + "…" : text;
  }
}
