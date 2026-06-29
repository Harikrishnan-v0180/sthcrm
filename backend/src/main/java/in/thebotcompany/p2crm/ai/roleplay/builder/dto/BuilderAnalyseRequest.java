package in.thebotcompany.p2crm.ai.roleplay.builder.dto;

import java.util.UUID;

public record BuilderAnalyseRequest(
    /** Optional — managers only. Null means analyse the authenticated user. */
    UUID employeeId,
    /** Optional project filter. */
    UUID projectId,
    /** Client-generated idempotency key to prevent duplicate runs. */
    String idempotencyKey) {

  /** Self-service variant: never accepts an employeeId from the client. */
  public record MeRequest(
      UUID projectId,
      String idempotencyKey) {}
}
