package in.thebotcompany.sthcrm.dashboard.dto;

import java.util.List;

public record SpeedSummaryResponse(
    // Bookings
    int bookingsMtd,
    long bookingsRevenueMtdPaise,
    int bookingsTotal,

    // Collections
    long collectionsMtdPaise,
    long outstandingOverduePaise,
    int overdueCount,

    // Top defaulters
    List<DefaulterRow> topDefaulters,

    // Tower construction progress
    List<TowerProgress> towerProgress,

    // Recent bookings
    List<RecentBooking> recentBookings
) {

  public record DefaulterRow(
      String buyerName,
      long overdueAmountPaise,
      int daysSinceOverdue,
      String bookingDisplayId
  ) {}

  public record TowerProgress(
      String towerName,
      String projectName,
      int completionPct,
      int delayedMilestones,
      int totalMilestones
  ) {}

  public record RecentBooking(
      String displayId,
      String customerName,
      String projectName,
      long totalSaleValuePaise,
      String bookingDate,
      String status,
      String executiveName
  ) {}
}
