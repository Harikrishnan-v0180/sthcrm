package in.thebotcompany.p2crm.sources.dto;

import in.thebotcompany.p2crm.sources.entity.CampaignStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CreateCampaignRequest(
    @NotNull UUID sourceId,
    @NotBlank String name,
    LocalDate startDate,
    LocalDate endDate,
    Long budget,
    Long costPerLeadEstimated,
    Integer targetLeadCount,
    BigDecimal targetConversionRate,
    String metaDataJson,
    CampaignStatus status) {}
