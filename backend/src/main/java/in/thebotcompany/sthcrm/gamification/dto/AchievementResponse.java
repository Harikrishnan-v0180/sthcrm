package in.thebotcompany.sthcrm.gamification.dto;

import java.time.Instant;

public record AchievementResponse(
    String id,
    String metric,
    String tier,
    int threshold,
    int currentValue,
    Instant unlockedAt) {}
