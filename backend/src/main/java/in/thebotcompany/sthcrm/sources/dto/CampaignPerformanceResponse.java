package in.thebotcompany.sthcrm.sources.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record CampaignPerformanceResponse(
    UUID campaignId,
    String campaignName,
    long totalLeadsReceived,
    long totalLeadsConverted,
    BigDecimal conversionRate,
    Long costPerConvertedLead) {}
