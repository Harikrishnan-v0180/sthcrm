package in.thebotcompany.sthcrm.gamification.dto;

import in.thebotcompany.sthcrm.gamification.entity.ExecutiveStreak;

public record StreakResponse(
    String streakType,
    int currentCount,
    int longestCount,
    int dailyQuota,
    String lastActivityDate) {

  public static StreakResponse fromEntity(ExecutiveStreak e, int dailyQuota) {
    return new StreakResponse(
        e.getStreakType().name(),
        e.getCurrentCount(),
        e.getLongestCount(),
        dailyQuota,
        e.getLastActivityDate() != null ? e.getLastActivityDate().toString() : null);
  }
}
