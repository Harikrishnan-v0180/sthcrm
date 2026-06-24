package in.thebotcompany.p2crm.leads.dto;

import in.thebotcompany.p2crm.leads.entity.LeadNote;
import java.time.Instant;
import java.util.UUID;

public record LeadNoteResponse(
    UUID id, UUID leadId, UUID userId, String noteText, Instant createdAt) {

  public static LeadNoteResponse fromEntity(LeadNote n) {
    return new LeadNoteResponse(
        n.getId(), n.getLeadId(), n.getUserId(), n.getNoteText(), n.getCreatedAt());
  }
}
