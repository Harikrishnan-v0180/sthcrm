package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.p2crm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.p2crm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.p2crm.ai.roleplay.entity.Speaker;
import java.time.Instant;
import java.util.UUID;

public record TurnResponse(
    UUID id,
    int sequenceNumber,
    Speaker speaker,
    String text,
    String languageCode,
    CustomerEmotion customerEmotion,
    IntentLevel intentLevel,
    ObjectionType objectionType,
    Instant createdAt) {

  public static TurnResponse fromEntity(RolePlayTurn t) {
    return new TurnResponse(
        t.getId(),
        t.getSequenceNumber(),
        t.getSpeaker(),
        t.getText(),
        t.getLanguageCode(),
        t.getCustomerEmotion(),
        t.getIntentLevel(),
        t.getObjectionType(),
        t.getCreatedAt());
  }
}
