package in.thebotcompany.sthcrm.leads.dto;

import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

public record UpdateLeadRequest(
    String fullName,
    String phone,
    String email,
    String altPhone,
    UUID projectId,
    String source,
    Long budgetMin,
    Long budgetMax,
    String preferredBhk,
    String preferredFacing,
    String possessionTimeline,
    LeadStage currentStage,
    String lostReason,
    LeadTemperature temperature,
    Instant nextFollowupAt,
    Set<String> tags,
    UUID channelPartnerId) {}
