package in.thebotcompany.sthcrm.whatsapp.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public record CreateCampaignRequest(
    @NotBlank String name,
    @NotNull UUID templateId,
    String audienceFilterJson,
    Integer audienceCount,
    Instant scheduledAt) {}
