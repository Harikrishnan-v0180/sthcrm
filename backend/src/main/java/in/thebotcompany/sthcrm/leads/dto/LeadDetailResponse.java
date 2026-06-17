package in.thebotcompany.sthcrm.leads.dto;

import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public record LeadDetailResponse(
    UUID id,
    String displayId,
    UUID projectId,
    String fullName,
    String phone,
    String email,
    String altPhone,
    String source,
    UUID sourceId,
    UUID campaignId,
    Long budgetMin,
    Long budgetMax,
    String preferredBhk,
    String preferredFacing,
    String possessionTimeline,
    LeadStage currentStage,
    String lostReason,
    UUID assignedToUserId,
    Instant assignedAt,
    UUID assignedByUserId,
    UUID ownerTeamId,
    UUID channelPartnerId,
    Integer score,
    LeadTemperature temperature,
    Instant lastContactedAt,
    Instant nextFollowupAt,
    UUID createdByUserId,
    Set<String> tags,
    List<LeadNoteResponse> notes,
    Instant createdAt,
    Instant updatedAt) {

  public static LeadDetailResponse fromEntity(Lead l, List<LeadNoteResponse> notes) {
    return new LeadDetailResponse(
        l.getId(),
        l.getDisplayId(),
        l.getProjectId(),
        l.getFullName(),
        l.getPhone(),
        l.getEmail(),
        l.getAltPhone(),
        l.getSource(),
        l.getSourceId(),
        l.getCampaignId(),
        l.getBudgetMin(),
        l.getBudgetMax(),
        l.getPreferredBhk(),
        l.getPreferredFacing(),
        l.getPossessionTimeline(),
        l.getCurrentStage(),
        l.getLostReason(),
        l.getAssignedToUserId(),
        l.getAssignedAt(),
        l.getAssignedByUserId(),
        l.getOwnerTeamId(),
        l.getChannelPartnerId(),
        l.getScore(),
        l.getTemperature(),
        l.getLastContactedAt(),
        l.getNextFollowupAt(),
        l.getCreatedByUserId(),
        l.getTags(),
        notes,
        l.getCreatedAt(),
        l.getUpdatedAt());
  }
}
