package in.thebotcompany.sthcrm.gamification.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.gamification.dto.AchievementResponse;
import in.thebotcompany.sthcrm.gamification.dto.GamificationSummaryResponse;
import in.thebotcompany.sthcrm.gamification.dto.LeaderboardRankingResponse;
import in.thebotcompany.sthcrm.gamification.dto.StreakResponse;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardConfig;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardEntry;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardConfigRepository;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardEntryRepository;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeaderboardService {

  private final LeaderboardConfigRepository configRepository;
  private final LeaderboardEntryRepository entryRepository;
  private final UserRepository userRepository;
  private final AchievementService achievementService;
  private final StreakService streakService;

  public LeaderboardService(
      LeaderboardConfigRepository configRepository,
      LeaderboardEntryRepository entryRepository,
      UserRepository userRepository,
      AchievementService achievementService,
      StreakService streakService) {
    this.configRepository = configRepository;
    this.entryRepository = entryRepository;
    this.userRepository = userRepository;
    this.achievementService = achievementService;
    this.streakService = streakService;
  }

  @Transactional(readOnly = true)
  public List<LeaderboardRankingResponse> getRankings(
      LeaderboardMetric metric, LeaderboardCycle cycle) {
    UUID tenantId = TenantContextHolder.getTenantId();

    List<LeaderboardConfig> configs =
        configRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(tenantId);

    LeaderboardConfig config =
        configs.stream()
            .filter(c -> c.getMetric() == metric && c.getCycle() == cycle)
            .findFirst()
            .orElse(null);

    if (config == null) {
      return List.of();
    }

    LocalDate cycleStart = computeCycleStart(cycle, LocalDate.now());
    List<LeaderboardEntry> entries =
        entryRepository.findRankings(tenantId, config.getId(), cycleStart);

    // Build user name map
    Map<UUID, String> userNames = buildUserNameMap(tenantId, entries);

    // Build achievement tier map for display
    Map<UUID, String> achievementTiers =
        achievementService.getHighestTierByMetric(tenantId, metric);

    return entries.stream()
        .map(
            e ->
                new LeaderboardRankingResponse(
                    e.getRank(),
                    e.getUserId().toString(),
                    userNames.getOrDefault(e.getUserId(), "Unknown"),
                    e.getScore(),
                    e.getPreviousRank(),
                    achievementTiers.get(e.getUserId())))
        .toList();
  }

  @Transactional(readOnly = true)
  public GamificationSummaryResponse getMyGamificationSummary(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    // Find best rank across all monthly leaderboards
    LocalDate cycleStart = computeCycleStart(LeaderboardCycle.monthly, LocalDate.now());
    List<LeaderboardEntry> myEntries =
        entryRepository.findByUserAndCycle(tenantId, userId, cycleStart);

    Integer bestRank = null;
    String topMetric = null;
    for (LeaderboardEntry entry : myEntries) {
      if (bestRank == null || entry.getRank() < bestRank) {
        bestRank = entry.getRank();
        // Resolve config to get metric name
        configRepository
            .findByIdAndTenantId(entry.getConfigId(), tenantId)
            .ifPresent(config -> {});
        topMetric = resolveMetricName(entry.getConfigId(), tenantId);
      }
    }

    List<AchievementResponse> achievements =
        achievementService.getMyAchievements(userId).achievements();
    List<StreakResponse> streaks = streakService.getMyStreaks(userId);

    return new GamificationSummaryResponse(bestRank, topMetric, achievements, streaks);
  }

  private String resolveMetricName(UUID configId, UUID tenantId) {
    return configRepository
        .findByIdAndTenantId(configId, tenantId)
        .map(c -> c.getMetric().name())
        .orElse(null);
  }

  private Map<UUID, String> buildUserNameMap(UUID tenantId, List<LeaderboardEntry> entries) {
    Set<UUID> userIds = entries.stream().map(LeaderboardEntry::getUserId).collect(Collectors.toSet());
    Map<UUID, String> map = new HashMap<>();
    for (UUID uid : userIds) {
      userRepository
          .findByIdAndTenantId(uid, tenantId)
          .map(User::getFullName)
          .ifPresent(name -> map.put(uid, name));
    }
    return map;
  }

  public static LocalDate computeCycleStart(LeaderboardCycle cycle, LocalDate now) {
    return switch (cycle) {
      case daily -> now;
      case weekly -> now.with(java.time.DayOfWeek.MONDAY);
      case monthly -> now.withDayOfMonth(1);
    };
  }
}
