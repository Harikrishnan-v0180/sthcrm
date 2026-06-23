package in.thebotcompany.sthcrm.ai.roleplay.dto;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvidence;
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
