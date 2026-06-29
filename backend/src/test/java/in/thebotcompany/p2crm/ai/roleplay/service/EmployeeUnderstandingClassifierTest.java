package in.thebotcompany.p2crm.ai.roleplay.service;

import static org.assertj.core.api.Assertions.assertThat;

import in.thebotcompany.p2crm.ai.roleplay.service.EmployeeUnderstandingClassifier.Understanding;
import org.junit.jupiter.api.Test;

class EmployeeUnderstandingClassifierTest {

  private final EmployeeUnderstandingClassifier classifier = new EmployeeUnderstandingClassifier();

  // ── Null / blank ────────────────────────────────────────────────────────────

  @Test
  void nullMessage_returnsUnrelatedOrUnclear() {
    assertThat(classifier.classify(null)).isEqualTo(Understanding.UNRELATED_OR_UNCLEAR);
  }

  @Test
  void blankMessage_returnsUnrelatedOrUnclear() {
    assertThat(classifier.classify("   ")).isEqualTo(Understanding.UNRELATED_OR_UNCLEAR);
  }

  // ── READY_TO_RETRY ──────────────────────────────────────────────────────────

  @Test
  void readyToRetry_letMeTry() {
    assertThat(classifier.classify("Okay, let me try again."))
        .isEqualTo(Understanding.READY_TO_RETRY);
  }

  @Test
  void readyToRetry_wantToPractice() {
    assertThat(classifier.classify("I want to practice again now."))
        .isEqualTo(Understanding.READY_TO_RETRY);
  }

  // ── REQUESTS_EXPLANATION ────────────────────────────────────────────────────

  @Test
  void requestsExplanation_canYouExplain() {
    assertThat(classifier.classify("Can you explain what you meant?"))
        .isEqualTo(Understanding.REQUESTS_EXPLANATION);
  }

  @Test
  void requestsExplanation_whatDoYouMean() {
    assertThat(classifier.classify("I'm not sure, what do you mean by that?"))
        .isEqualTo(Understanding.REQUESTS_EXPLANATION);
  }

  // ── DISAGREES_WITH_FEEDBACK ─────────────────────────────────────────────────

  @Test
  void disagreeWithFeedback_iDisagree() {
    assertThat(classifier.classify("I disagree with that score."))
        .isEqualTo(Understanding.DISAGREES_WITH_FEEDBACK);
  }

  @Test
  void disagreeWithFeedback_notFair() {
    assertThat(classifier.classify("That is not fair, I answered correctly."))
        .isEqualTo(Understanding.DISAGREES_WITH_FEEDBACK);
  }

  // ── LACKS_PROJECT_KNOWLEDGE ─────────────────────────────────────────────────

  @Test
  void lacksProjectKnowledge_didNotKnow() {
    assertThat(classifier.classify("I didn't know the price for that unit."))
        .isEqualTo(Understanding.LACKS_PROJECT_KNOWLEDGE);
  }

  @Test
  void lacksProjectKnowledge_wasNotSure() {
    assertThat(classifier.classify("I was not sure about the details so I guessed."))
        .isEqualTo(Understanding.LACKS_PROJECT_KNOWLEDGE);
  }

  @Test
  void lacksProjectKnowledge_didNotHaveInformation() {
    assertThat(classifier.classify("I didn't have the information available at that time."))
        .isEqualTo(Understanding.LACKS_PROJECT_KNOWLEDGE);
  }

  // ── LACKS_COMMUNICATION_CLARITY ─────────────────────────────────────────────

  @Test
  void lacksCommunicationClarity_couldNotExplain() {
    assertThat(classifier.classify("I could not explain it clearly to the customer."))
        .isEqualTo(Understanding.LACKS_COMMUNICATION_CLARITY);
  }

  @Test
  void lacksCommunicationClarity_couldntClarify() {
    assertThat(classifier.classify("I couldn't clarify the payment schedule properly."))
        .isEqualTo(Understanding.LACKS_COMMUNICATION_CLARITY);
  }

  @Test
  void lacksCommunicationClarity_hardToExplain() {
    assertThat(classifier.classify("It was hard to explain the loan process step by step."))
        .isEqualTo(Understanding.LACKS_COMMUNICATION_CLARITY);
  }

  // ── MADE_AN_ASSUMPTION ──────────────────────────────────────────────────────

  @Test
  void madeAnAssumption_iAssumed() {
    assertThat(classifier.classify("I assumed the price was around 80 lakhs."))
        .isEqualTo(Understanding.MADE_AN_ASSUMPTION);
  }

  @Test
  void madeAnAssumption_iWasGuessing() {
    assertThat(classifier.classify("I was guessing based on old data."))
        .isEqualTo(Understanding.MADE_AN_ASSUMPTION);
  }

  @Test
  void madeAnAssumption_iEstimated() {
    assertThat(classifier.classify("I estimated it would be around that price."))
        .isEqualTo(Understanding.MADE_AN_ASSUMPTION);
  }

  // ── LACKS_CONFIDENCE ────────────────────────────────────────────────────────

  @Test
  void lacksConfidence_iWasNervous() {
    assertThat(classifier.classify("I was nervous and panicked under pressure."))
        .isEqualTo(Understanding.LACKS_CONFIDENCE);
  }

  @Test
  void lacksConfidence_feltPressured() {
    assertThat(classifier.classify("I felt pressured by the customer's tone."))
        .isEqualTo(Understanding.LACKS_CONFIDENCE);
  }

  // ── UNDERSTANDS_MISTAKE ─────────────────────────────────────────────────────

  @Test
  void understandsMistake_iSeeMyMistake() {
    assertThat(classifier.classify("I see my mistake now, I should have verified first."))
        .isEqualTo(Understanding.UNDERSTANDS_MISTAKE);
  }

  @Test
  void understandsMistake_youreRight() {
    assertThat(classifier.classify("You're right, I was wrong to assume that."))
        .isEqualTo(Understanding.UNDERSTANDS_MISTAKE);
  }

  @Test
  void understandsMistake_iShouldHave() {
    assertThat(classifier.classify("I should have asked for clarification before answering."))
        .isEqualTo(Understanding.UNDERSTANDS_MISTAKE);
  }

  // ── PARTIALLY_UNDERSTANDS ───────────────────────────────────────────────────

  @Test
  void partiallyUnderstands_iThinkICouldHave() {
    assertThat(classifier.classify("I think I could have done better explaining the EMI."))
        .isEqualTo(Understanding.PARTIALLY_UNDERSTANDS);
  }

  @Test
  void partiallyUnderstands_maybeIShould() {
    assertThat(classifier.classify("Maybe I should have asked more questions first."))
        .isEqualTo(Understanding.PARTIALLY_UNDERSTANDS);
  }

  // ── DOES_NOT_UNDERSTAND (default) ───────────────────────────────────────────

  @Test
  void doesNotUnderstand_genericResponse() {
    assertThat(classifier.classify("The customer asked about the price."))
        .isEqualTo(Understanding.DOES_NOT_UNDERSTAND);
  }

  @Test
  void doesNotUnderstand_unrelatedPhrase() {
    assertThat(classifier.classify("I went to the office yesterday."))
        .isEqualTo(Understanding.DOES_NOT_UNDERSTAND);
  }

  // ── Case-insensitivity ──────────────────────────────────────────────────────

  @Test
  void classificationIsCaseInsensitive() {
    assertThat(classifier.classify("I SHOULD HAVE asked first."))
        .isEqualTo(Understanding.UNDERSTANDS_MISTAKE);
  }

  // ── Priority ordering: READY_TO_RETRY before other signals ─────────────────

  @Test
  void retryIntentTakesPriorityOverOtherSignals() {
    // Contains both "let me try" (READY_TO_RETRY) and "I was nervous" (LACKS_CONFIDENCE)
    assertThat(classifier.classify("I was nervous but let me try again."))
        .isEqualTo(Understanding.READY_TO_RETRY);
  }
}
