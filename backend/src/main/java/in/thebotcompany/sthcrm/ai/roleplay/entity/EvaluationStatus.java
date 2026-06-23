package in.thebotcompany.sthcrm.ai.roleplay.entity;

public enum EvaluationStatus {
  /** Session completed, evaluation queued but not yet picked up by consumer. */
  QUEUED,
  /** Consumer is actively running the evaluation. */
  IN_PROGRESS,
  /** Evaluation finished successfully. */
  COMPLETED,
  /** Evaluation failed — evaluation record has failureCode set. */
  FAILED,
  /** Legacy alias — kept for backward compat; treated as QUEUED in service code. */
  PENDING
}
