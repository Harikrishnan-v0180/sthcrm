package in.thebotcompany.sthcrm.cp.dto;

import java.util.UUID;

/**
 * One row of the tenant-wide CP leaderboard. Ordered by either leads or
 * bookings depending on the request param.
 */
public record CpLeaderboardRow(
    UUID channelPartnerId,
    String partnerName,
    long totalLeads,
    long bookings,
    double conversionRate,
    long commissionEarnedPaise) {}
