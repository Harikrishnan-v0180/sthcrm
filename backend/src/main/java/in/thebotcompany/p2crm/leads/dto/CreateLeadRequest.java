package in.thebotcompany.p2crm.leads.dto;

import in.thebotcompany.p2crm.leads.entity.LeadTemperature;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

public record CreateLeadRequest(
    @NotBlank String fullName,
    @NotBlank String phone,
    String email,
    String altPhone,
    UUID projectId,
    String source,
    UUID sourceId,
    UUID campaignId,
    Long budgetMin,
    Long budgetMax,
    String preferredBhk,
    String preferredFacing,
    String possessionTimeline,
    LeadTemperature temperature,
    Instant nextFollowupAt,
    Set<String> tags,
    UUID assignedToUserId) {}
