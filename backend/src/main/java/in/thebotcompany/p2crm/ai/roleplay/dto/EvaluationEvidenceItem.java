package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvidence;
import java.util.UUID;

public record EvaluationEvidenceItem(
    UUID id,
    UUID turnId,
    Integer sequenceNumber,
    String speaker,
    String excerpt,
    String observation) {

  public static EvaluationEvidenceItem fromEntity(RolePlayEvidence e) {
    return new EvaluationEvidenceItem(
        e.getId(), e.getTurnId(), e.getSequenceNumber(),
        e.getSpeaker(), e.getExcerpt(), e.getObservation());
  }
}
