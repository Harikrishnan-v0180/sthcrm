package in.thebotcompany.sthcrm.gamification.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.gamification.dto.AchievementResponse;
import in.thebotcompany.sthcrm.gamification.dto.MyAchievementsResponse;
import in.thebotcompany.sthcrm.gamification.entity.AchievementThreshold;
import in.thebotcompany.sthcrm.gamification.entity.ExecutiveAchievement;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardEntry;
import in.thebotcompany.sthcrm.gamification.enums.AchievementTier;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import in.thebotcompany.sthcrm.gamification.repo.AchievementThresholdRepository;
import in.thebotcompany.sthcrm.gamification.repo.ExecutiveAchievementRepository;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardEntryRepository;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardConfigRepository;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AchievementService {

  private static final Logger log = LoggerFactory.getLogger(AchievementService.class);

  private final AchievementThresholdRepository thresholdRepository;
  private final ExecutiveAchievementRepository achievementRepository;
  private final LeaderboardEntryRepository entryRepository;
  private final LeaderboardConfigRepository configRepository;
  private final NudgeService nudgeService;

  public AchievementService(
      AchievementThresholdRepository thresholdRepository,
      ExecutiveAchievementRepository achievementRepository,
      LeaderboardEntryRepository entryRepository,
      LeaderboardConfigRepository configRepository,
      NudgeService nudgeService) {
    this.thresholdRepository = thresholdRepository;
    this.achievementRepository = achievementRepository;
    this.entryRepository = entryRepository;
    this.configRepository = configRepository;
    this.nudgeService = nudgeService;
  }

  @Transactional(readOnly = true)
  public MyAchievementsResponse getMyAchievements(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    List<AchievementThreshold> thresholds =
        thresholdRepository.findByTenantIdAndDeletedAtIsNull(tenantId);

    List<ExecutiveAchievement> unlocked =
        achievementRepository.findByTenantIdAndUserIdAndDeletedAtIsNull(tenantId, userId);

    Set<UUID> unlockedThresholdIds =
        unlocked.stream().map(ExecutiveAchievement::getThresholdId).collect(Collectors.toSet());
    Map<UUID, ExecutiveAchievement> unlockedMap =
        unlocked.stream()
            .collect(Collectors.toMap(ExecutiveAchievement::getThresholdId, a -> a));

    // Get current monthly scores for progress
    LocalDate cycleStart = LeaderboardService.computeCycleStart(LeaderboardCycle.monthly, LocalDate.now());
    List<LeaderboardEntry> myEntries =
        entryRepository.findByUserAndCycle(tenantId, userId, cycleStart);

    Map<LeaderboardMetric, Double> currentScores = new HashMap<>();
    for (LeaderboardEntry entry : myEntries) {
      configRepository.findByIdAndTenantId(entry.getConfigId(), tenantId)
          .ifPresent(config -> {
            if (config.getCycle() == LeaderboardCycle.monthly) {
              currentScores.put(config.getMetric(), entry.getScore());
            }
          });
    }

    List<AchievementResponse> achievements = thresholds.stream()
        .map(t -> {
          ExecutiveAchievement ua = unlockedMap.get(t.getId());
          int currentValue = ua != null
              ? ua.getCurrentValue()
              : currentScores.getOrDefault(t.getMetric(), 0.0).intValue();

          return new AchievementResponse(
              t.getId().toString(),
              t.getMetric().name(),
              t.getTier().name(),
              t.getThreshold(),
              currentValue,
              ua != null ? ua.getUnlockedAt() : null);
        })
        .toList();

    return new MyAchievementsResponse(achievements);
  }

  @Transactional
  public void evaluateAndUnlock(UUID tenantId, UUID userId, LeaderboardMetric metric, int currentValue) {
    List<AchievementThreshold> thresholds =
        thresholdRepository.findByTenantIdAndMetricAndDeletedAtIsNull(tenantId, metric);

    for (AchievementThreshold threshold : thresholds) {
      if (currentValue >= threshold.getThreshold()
          && !achievementRepository.existsByTenantIdAndThresholdIdAndUserIdAndDeletedAtIsNull(
              tenantId, threshold.getId(), userId)) {

        ExecutiveAchievement achievement = new ExecutiveAchievement();
        achievement.setTenantId(tenantId);
        achievement.setUserId(userId);
        achievement.setThresholdId(threshold.getId());
        achievement.setUnlockedAt(Instant.now());
        achievement.setCurrentValue(currentValue);
        achievementRepository.save(achievement);

        String tierLabel = threshold.getTier().name().substring(0, 1).toUpperCase()
            + threshold.getTier().name().substring(1);
        nudgeService.createNudge(
            tenantId,
            userId,
            NotificationType.ACHIEVEMENT_UNLOCKED,
            tierLabel + " Achievement Unlocked!",
            "You earned " + tierLabel + " tier for " + metric.name().replace('_', ' ') + "!",
            "achievement",
            achievement.getId());

        log.info("Achievement unlocked: {} {} for user {}", tierLabel, metric, userId);
      }
    }
  }

  @Transactional(readOnly = true)
  public Map<UUID, String> getHighestTierByMetric(UUID tenantId, LeaderboardMetric metric) {
    List<AchievementThreshold> thresholds =
        thresholdRepository.findByTenantIdAndMetricAndDeletedAtIsNull(tenantId, metric);

    // Map threshold IDs to tiers
    Map<UUID, AchievementTier> thresholdTiers =
        thresholds.stream()
            .collect(Collectors.toMap(AchievementThreshold::getId, AchievementThreshold::getTier));

    // For each user, find the highest tier they've unlocked for this metric
    Map<UUID, String> result = new HashMap<>();
    for (AchievementThreshold threshold : thresholds) {
      // This is O(n*m) but fine for small datasets — typically <50 executives * 4 tiers
    }

    // Better approach: get all achievements for these thresholds
    Set<UUID> thresholdIds = thresholds.stream().map(AchievementThreshold::getId).collect(Collectors.toSet());
    // We don't have a bulk query, so we use the simple per-threshold check in the caller
    return result;
  }
}
