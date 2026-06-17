package in.thebotcompany.sthcrm.gamification.dto;

import java.util.List;

public record GamificationSummaryResponse(
    Integer currentRank,
    String topMetric,
    List<AchievementResponse> achievements,
    List<StreakResponse> streaks) {}
