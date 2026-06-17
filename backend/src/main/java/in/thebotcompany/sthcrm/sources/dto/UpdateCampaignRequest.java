package in.thebotcompany.sthcrm.sources.dto;

import in.thebotcompany.sthcrm.sources.entity.CampaignStatus;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * PATCH payload — all fields optional, only non-null values applied. {@code sourceId} is excluded
 * deliberately: moving a campaign to a different source would orphan attribution for already-routed
 * leads.
 */
public record UpdateCampaignRequest(
    String name,
    LocalDate startDate,
    LocalDate endDate,
    Long budget,
    Long costPerLeadEstimated,
    Integer targetLeadCount,
    BigDecimal targetConversionRate,
    String metaDataJson,
    CampaignStatus status) {}
