package in.thebotcompany.sthcrm.ai.roleplay.dto;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayComplianceWarning;
import java.util.UUID;

public record ComplianceWarningResponse(
    UUID id,
    String severity,
    String description,
    UUID turnId,
    Integer sequenceNumber) {

  public static ComplianceWarningResponse fromEntity(RolePlayComplianceWarning w) {
    return new ComplianceWarningResponse(
        w.getId(), w.getSeverity(), w.getDescription(), w.getTurnId(), w.getSequenceNumber());
  }
}
