package in.thebotcompany.sthcrm.dashboard.dto;

import java.time.Instant;
import java.util.List;

public record WarRoomResponse(
    int bookingsToday,
    int visitsToday,
    int visitsCompleted,
    int callsToday,
    int newLeadsToday,
    int monthlyTarget,
    int monthlyBookings,
    double targetProgress,
    TopPerformer topPerformer,
    List<ActivityItem> recentActivity) {

  public record TopPerformer(String userId, String userName, int bookingsToday) {}

  public record ActivityItem(
      String action, String actorName, String description, Instant timestamp) {}
}
