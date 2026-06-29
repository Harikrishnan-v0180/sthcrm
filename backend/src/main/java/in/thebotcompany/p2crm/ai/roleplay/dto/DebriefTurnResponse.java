package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefTurn;
import java.time.Instant;
import java.util.UUID;

public record DebriefTurnResponse(
    UUID id,
    String speaker,
    String turnType,
    String text,
    UUID relatedRoleplayTurnId,
    int sequenceNumber,
    String requestedCategory,
    String coachIntent,
    Instant createdAt
) {
  public static DebriefTurnResponse fromEntity(CoachDebriefTurn t) {
    return new DebriefTurnResponse(
        t.getId(),
        t.getSpeaker().name(),
        t.getTurnType().name(),
        t.getText(),
        t.getRelatedRoleplayTurnId(),
        t.getSequenceNumber(),
        t.getRequestedCategory(),
        t.getCoachIntent(),
        t.getCreatedAt()
    );
  }
}
