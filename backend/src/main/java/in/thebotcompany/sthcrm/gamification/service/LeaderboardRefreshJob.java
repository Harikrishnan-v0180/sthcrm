package in.thebotcompany.sthcrm.gamification.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardConfig;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardEntry;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardConfigRepository;
import in.thebotcompany.sthcrm.gamification.repo.LeaderboardEntryRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.pipeline.repo.LeadStageHistoryRepository;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.time.*;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@SystemBoundary
public class LeaderboardRefreshJob {

  private static final Logger log = LoggerFactory.getLogger(LeaderboardRefreshJob.class);

  private static final List<UserRole> SALES_ROLES =
      List.of(UserRole.SALES_EXECUTIVE, UserRole.TEAM_LEAD);

  private final TenantRepository tenantRepository;
  private final UserRepository userRepository;
  private final LeaderboardConfigRepository configRepository;
  private final LeaderboardEntryRepository entryRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final CallLogRepository callLogRepository;
  private final LeadStageHistoryRepository stageHistoryRepository;
  private final LeadRepository leadRepository;

  public LeaderboardRefreshJob(
      TenantRepository tenantRepository,
      UserRepository userRepository,
      LeaderboardConfigRepository configRepository,
      LeaderboardEntryRepository entryRepository,
      SiteVisitRepository siteVisitRepository,
      CallLogRepository callLogRepository,
      LeadStageHistoryRepository stageHistoryRepository,
      LeadRepository leadRepository) {
    this.tenantRepository = tenantRepository;
    this.userRepository = userRepository;
    this.configRepository = configRepository;
    this.entryRepository = entryRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.callLogRepository = callLogRepository;
    this.stageHistoryRepository = stageHistoryRepository;
    this.leadRepository = leadRepository;
  }

  @Scheduled(fixedRate = 90000)
  public void refreshLeaderboards() {
    List<Tenant> tenants = tenantRepository.findAll();
    int totalRefreshed = 0;

    for (Tenant tenant : tenants) {
      try {
        TenantContextHolder.setTenantId(tenant.getId());
        totalRefreshed += refreshForTenant(tenant.getId());
      } catch (Exception e) {
        log.error("Leaderboard refresh failed for tenant {}", tenant.getId(), e);
      } finally {
        TenantContextHolder.clear();
      }
    }

    if (totalRefreshed > 0) {
      log.info("Leaderboard refresh complete: {} entries across {} tenants", totalRefreshed, tenants.size());
    }
  }

  @Transactional
  public int refreshForTenant(UUID tenantId) {
    List<LeaderboardConfig> configs =
        configRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(tenantId);

    List<User> salesUsers = userRepository.findActiveByTenantIdAndRoleIn(tenantId, SALES_ROLES);

    if (salesUsers.isEmpty()) return 0;

    // Pre-fetch conversion rate data for the current month
    Instant monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay(ZoneId.of("Asia/Kolkata")).toInstant();
    List<Object[]> conversionData = leadRepository.conversionRateByExecutive(tenantId, monthStart);
    Map<UUID, double[]> conversionMap = new HashMap<>();
    for (Object[] row : conversionData) {
      UUID userId = (UUID) row[0];
      long total = ((Number) row[1]).longValue();
      long booked = ((Number) row[2]).longValue();
      conversionMap.put(userId, new double[] {total, booked});
    }

    int entriesUpserted = 0;

    for (LeaderboardConfig config : configs) {
      LocalDate cycleStart = LeaderboardService.computeCycleStart(config.getCycle(), LocalDate.now());
      LocalDate previousCycleStart = computePreviousCycleStart(config.getCycle(), cycleStart);
      Instant from = cycleStart.atStartOfDay(ZoneId.of("Asia/Kolkata")).toInstant();
      Instant to = Instant.now();

      // Compute scores for all users
      List<UserScore> scores = new ArrayList<>();
      for (User user : salesUsers) {
        double score = computeScore(config.getMetric(), tenantId, user.getId(), from, to, conversionMap);
        scores.add(new UserScore(user.getId(), score));
      }

      // Sort descending by score
      scores.sort(Comparator.comparingDouble(UserScore::score).reversed());

      // Fetch previous cycle rankings for trend
      Map<UUID, Integer> previousRanks = new HashMap<>();
      List<LeaderboardEntry> previousEntries =
          entryRepository.findRankings(tenantId, config.getId(), previousCycleStart);
      for (LeaderboardEntry pe : previousEntries) {
        previousRanks.put(pe.getUserId(), pe.getRank());
      }

      // Upsert entries with rank
      int rank = 1;
      for (UserScore us : scores) {
        Optional<LeaderboardEntry> existing =
            entryRepository.findByConfigAndCycleAndUser(tenantId, config.getId(), cycleStart, us.userId());

        LeaderboardEntry entry = existing.orElseGet(() -> {
          LeaderboardEntry e = new LeaderboardEntry();
          e.setTenantId(tenantId);
          e.setConfigId(config.getId());
          e.setUserId(us.userId());
          e.setCycleStart(cycleStart);
          return e;
        });

        entry.setScore(us.score());
        entry.setRank(rank);
        entry.setPreviousRank(previousRanks.get(us.userId()));
        entryRepository.save(entry);

        rank++;
        entriesUpserted++;
      }
    }

    return entriesUpserted;
  }

  private double computeScore(
      LeaderboardMetric metric, UUID tenantId, UUID userId,
      Instant from, Instant to, Map<UUID, double[]> conversionMap) {
    return switch (metric) {
      case bookings ->
          stageHistoryRepository.countByUserAndStageInRange(tenantId, userId, "booked", from, to);
      case site_visits ->
          siteVisitRepository.countCompletedByExecutiveInRange(tenantId, userId, from, to);
      case calls_connected ->
          callLogRepository.countCompletedByExecutiveInRange(tenantId, userId, from, to);
      case conversion_rate -> {
        double[] data = conversionMap.getOrDefault(userId, new double[] {0, 0});
        yield data[0] > 0 ? (data[1] / data[0]) * 100.0 : 0.0;
      }
    };
  }

  private LocalDate computePreviousCycleStart(LeaderboardCycle cycle, LocalDate currentStart) {
    return switch (cycle) {
      case daily -> currentStart.minusDays(1);
      case weekly -> currentStart.minusWeeks(1);
      case monthly -> currentStart.minusMonths(1);
    };
  }

  private record UserScore(UUID userId, double score) {}
}
