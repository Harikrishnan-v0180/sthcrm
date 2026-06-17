package in.thebotcompany.sthcrm.dashboard.dto;

import java.math.BigDecimal;
import java.util.List;

public record ExecutiveDashboardResponse(
    int tasksDueToday,
    List<StageCount> activeLeadsByStage,
    long siteVisitsThisWeek,
    long bookingsThisMonth,
    BigDecimal conversionRateLast30Days,
    int callsTotal,
    int callsConnected,
    BigDecimal connectRate) {

  public record StageCount(String stage, String displayName, long count) {}
}
