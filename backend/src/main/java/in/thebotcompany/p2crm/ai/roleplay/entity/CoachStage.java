package in.thebotcompany.p2crm.ai.roleplay.entity;

/**
 * Ordered stages of a single-weak-turn coach debrief.
 *
 * The LLM receives the current stage and returns the next stage it wants to
 * advance to.  The backend persists it so every subsequent turn has accurate
 * context even if the user refreshes or reconnects.
 *
 * RETRY itself is managed by the frontend/voice layer; the backend advances
 * from RETRY_PREPARATION to RETRY_SCORING when the employee submits their
 * improved response via the submitRetry endpoint.
 */
public enum CoachStage {

    /** Warm welcome, score summary, introduce the weak turn to be reviewed. */
    OPENING,

    /** Quote the exact transcript evidence; name what was missing or incorrect. */
    EVIDENCE_REVIEW,

    /** Ask one open question — what was the employee thinking at that moment? */
    REFLECTION,

    /**
     * Based on the employee's self-analysis, identify the root cause:
     * knowledge gap, skill gap, or confidence issue.
     */
    DIAGNOSIS,

    /** Give one concrete improvement principle with a model-answer example. */
    GUIDANCE,

    /** Coach prompts the employee to retry the specific customer question. */
    RETRY_PREPARATION,

    /**
     * Employee is attempting the retry (voice/text input is being captured by
     * the frontend — no coach message is generated in this stage).
     */
    RETRY,

    /** Detailed feedback on the improved response compared with the original. */
    RETRY_SCORING,

    /** Side-by-side comparison: what improved, what still needs work. */
    COMPARISON,

    /** 1–2 concrete next-practice actions to consolidate the learning. */
    NEXT_ACTION,

    /** Warm closing; debrief ends. */
    COMPLETED
}
