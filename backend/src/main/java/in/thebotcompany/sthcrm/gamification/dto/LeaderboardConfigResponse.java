package in.thebotcompany.sthcrm.gamification.dto;

import in.thebotcompany.sthcrm.gamification.entity.LeaderboardConfig;

public record LeaderboardConfigResponse(
    String id,
    String metric,
    String cycle,
    boolean isActive) {

  public static LeaderboardConfigResponse fromEntity(LeaderboardConfig e) {
    return new LeaderboardConfigResponse(
        e.getId().toString(),
        e.getMetric().name(),
        e.getCycle().name(),
        e.isActive());
  }
}
