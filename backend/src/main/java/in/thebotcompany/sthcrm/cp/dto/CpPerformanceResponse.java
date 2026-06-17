package in.thebotcompany.sthcrm.cp.dto;

import java.util.UUID;

/**
 * Aggregated performance snapshot for one channel partner. Designed to
 * answer "is this CP worth keeping?" in a single API call: lead volume,
 * conversion rate, and commission flow.
 */
public record CpPerformanceResponse(
    UUID channelPartnerId,
    String partnerName,
    long totalLeadsReferred,
    long leadsInPipeline,
    long leadsBooked,
    long leadsLost,
    double conversionRate, // 0.0 → 1.0
    /** Commissions live as paise; aggregated across all commission rows. */
    long commissionAccruedPaise,
    long commissionPayablePaise,
    long commissionPaidPaise,
    long commissionCount) {}
