package in.thebotcompany.sthcrm.dashboard.dto;

import java.math.BigDecimal;
import java.util.List;

public record ManagerDashboardResponse(
    List<FunnelStage> pipelineFunnel,
    TeamVisits teamVisits,
    TeamBookings teamBookings,
    List<OverdueByExecutive> overdueFollowups,
    List<SourceMix> leadSourceMix,
    List<ExecutiveConversion> conversionByExecutive,
    CallOverview callOverview,
    long totalLeads,
    RangeStats rangeStats) {

  public record CallOverview(int total, int connected, BigDecimal connectRate) {}

  public record FunnelStage(String stage, String displayName, long count, String color) {}

  public record TeamVisits(long today, long thisWeek) {}

  public record TeamBookings(long thisMonth, Long target) {}

  public record OverdueByExecutive(String userId, String userName, long overdueCount) {}

  /** KPI stats computed for the requested from/to date range. */
  public record RangeStats(long leads, long visits, int calls, int callsConnected) {}

  public record SourceMix(String source, long count, BigDecimal percentage) {}

  public record ExecutiveConversion(
      String userId,
      String userName,
      long totalLeads,
      long bookedLeads,
      BigDecimal conversionRate) {}
}
