package in.thebotcompany.p2crm.ai.roleplay.dto;

import java.util.List;

/** Single aggregate response for the Role-Play Analytics dashboard. */
public record DashboardAnalyticsResponse(
    DashboardSummaryDto summary,
    List<DashboardScoreTrendDto> scoreTrend,
    List<DashboardBandDto> performanceBands,
    List<DashboardCategoryDto> categoryPerformance,
    List<DashboardLeaderboardEntryDto> leaderboard,
    List<DashboardRecentSessionDto> recentSessions,
    DashboardInsightsDto insights,
    String generatedAt
) {}
