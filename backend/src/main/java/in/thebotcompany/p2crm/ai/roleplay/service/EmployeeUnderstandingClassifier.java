package in.thebotcompany.p2crm.ai.roleplay.service;

import org.springframework.stereotype.Component;

/**
 * Deterministic (non-LLM) classifier for how well an employee's debrief response
 * demonstrates understanding of their coaching feedback.
 *
 * <p>Runs before every coach-turn LLM call. The result is injected into the prompt
 * so the LLM knows exactly what type of follow-up question to generate, preventing
 * it from repeating the same generic reflection question.
 */
@Component
public class EmployeeUnderstandingClassifier {

  public enum Understanding {
    UNDERSTANDS_MISTAKE,
    PARTIALLY_UNDERSTANDS,
    DOES_NOT_UNDERSTAND,
    LACKS_PROJECT_KNOWLEDGE,
    LACKS_COMMUNICATION_CLARITY,
    MADE_AN_ASSUMPTION,
    LACKS_CONFIDENCE,
    DISAGREES_WITH_FEEDBACK,
    REQUESTS_EXPLANATION,
    READY_TO_RETRY,
    UNRELATED_OR_UNCLEAR
  }

  public Understanding classify(String message) {
    if (message == null || message.isBlank()) return Understanding.UNRELATED_OR_UNCLEAR;

    String lower = normalise(message);

    // READY_TO_RETRY — check early to avoid overlap with other signals
    if (containsAny(lower,
        "let me try", "i want to try", "i'll try", "i will try",
        "retry", "practice again", "ready to practice", "try now",
        "let me practice", "want to practice")) {
      return Understanding.READY_TO_RETRY;
    }

    // REQUESTS_EXPLANATION — wants the coach to clarify
    if (containsAny(lower,
        "can you explain", "please explain", "what do you mean",
        "could you clarify", "i don't understand the question",
        "what exactly", "can you repeat", "i am confused about the question",
        "i did not understand what you asked")) {
      return Understanding.REQUESTS_EXPLANATION;
    }

    // DISAGREES_WITH_FEEDBACK — disputes the evaluation
    if (containsAny(lower,
        "i disagree", "that is wrong", "not fair", "unfair",
        "incorrect score", "wrong score", "that's not right",
        "don't agree", "i do not agree", "i think that is incorrect",
        "this is unfair", "i did not do that")) {
      return Understanding.DISAGREES_WITH_FEEDBACK;
    }

    // LACKS_PROJECT_KNOWLEDGE — explicitly says they didn't know the information
    if (containsAny(lower,
        "i didn't know", "i did not know", "i don't know", "i do not know",
        "was not sure", "wasn't sure", "not sure about the price",
        "didn't know the price", "don't know the details",
        "not aware", "didn't have the information", "i had no information",
        "i didn't have the data", "i don't have the data",
        "i was not aware", "no information available",
        "i did not have", "did not have access")) {
      return Understanding.LACKS_PROJECT_KNOWLEDGE;
    }

    // LACKS_COMMUNICATION_CLARITY — knows the answer but struggles to say it
    if (containsAny(lower,
        "could not explain", "couldn't explain", "couldn't clarify",
        "hard to explain", "difficult to explain", "couldn't articulate",
        "could not clarify", "could not put it", "could not say it clearly",
        "i cannot explain", "i could not find the words",
        "not able to explain", "unable to explain",
        "i could not phrase", "i could not express",
        "could not present it", "could not communicate")) {
      return Understanding.LACKS_COMMUNICATION_CLARITY;
    }

    // MADE_AN_ASSUMPTION — was guessing or estimating
    if (containsAny(lower,
        "i assumed", "i thought it was", "i was guessing", "i estimated",
        "i guessed", "i thought it would be", "i assumed the price",
        "i thought that was correct", "i estimated it",
        "i made an assumption", "i was assuming")) {
      return Understanding.MADE_AN_ASSUMPTION;
    }

    // LACKS_CONFIDENCE — felt pressured or nervous
    if (containsAny(lower,
        "i was nervous", "felt pressured", "not confident", "nervous",
        "panicked", "i panicked", "pressure", "felt rushed",
        "felt uncomfortable", "i felt stressed", "was scared",
        "felt anxious", "i was under pressure", "felt overwhelmed")) {
      return Understanding.LACKS_CONFIDENCE;
    }

    // UNDERSTANDS_MISTAKE — clearly identifies what went wrong
    if (containsAny(lower,
        "i understand now", "i see my mistake", "i was wrong", "i should have",
        "i realize", "i realise", "i understand the mistake", "i see the issue",
        "i see now", "you're right", "you are right", "i know now", "i get it now",
        "that was wrong", "i should not have", "i made a mistake",
        "i know what went wrong", "i understand what i did wrong",
        "i see what i did wrong", "i see the problem now")) {
      return Understanding.UNDERSTANDS_MISTAKE;
    }

    // PARTIALLY_UNDERSTANDS — weaker acknowledgement of an issue
    if (containsAny(lower,
        "i think i understand", "maybe i should", "i was trying to",
        "i tried to", "perhaps i should", "i think i could have",
        "i could have done better", "i think the issue was",
        "i believe i should", "probably i should")) {
      return Understanding.PARTIALLY_UNDERSTANDS;
    }

    return Understanding.DOES_NOT_UNDERSTAND;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private static boolean containsAny(String lower, String... patterns) {
    for (String p : patterns) {
      if (lower.contains(p)) return true;
    }
    return false;
  }

  private static String normalise(String s) {
    return s.toLowerCase()
        .replaceAll("[^a-z0-9 ']", " ")
        .replaceAll(" +", " ")
        .trim();
  }
}
