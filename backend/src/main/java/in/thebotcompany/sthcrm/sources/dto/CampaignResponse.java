package in.thebotcompany.sthcrm.sources.dto;

import in.thebotcompany.sthcrm.sources.entity.Campaign;
import in.thebotcompany.sthcrm.sources.entity.CampaignStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record CampaignResponse(
    UUID id,
    UUID sourceId,
    String sourceName,
    String name,
    LocalDate startDate,
    LocalDate endDate,
    Long budget,
    Long costPerLeadEstimated,
    Integer targetLeadCount,
    BigDecimal targetConversionRate,
    String metaDataJson,
    CampaignStatus status,
    Instant createdAt,
    Instant updatedAt) {

  public static CampaignResponse fromEntity(Campaign c, String sourceName) {
    return new CampaignResponse(
        c.getId(),
        c.getSourceId(),
        sourceName,
        c.getName(),
        c.getStartDate(),
        c.getEndDate(),
        c.getBudget(),
        c.getCostPerLeadEstimated(),
        c.getTargetLeadCount(),
        c.getTargetConversionRate(),
        c.getMetaDataJson(),
        c.getStatus(),
        c.getCreatedAt(),
        c.getUpdatedAt());
  }
}
