package in.thebotcompany.p2crm.leads.dto;

import in.thebotcompany.p2crm.leads.entity.LeadStage;
import in.thebotcompany.p2crm.leads.entity.LeadTemperature;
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
