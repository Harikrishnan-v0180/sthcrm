package in.thebotcompany.sthcrm.gamification.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.gamification.dto.StreakResponse;
import in.thebotcompany.sthcrm.gamification.entity.ExecutiveStreak;
import in.thebotcompany.sthcrm.gamification.entity.StreakQuota;
import in.thebotcompany.sthcrm.gamification.enums.StreakType;
import in.thebotcompany.sthcrm.gamification.repo.ExecutiveStreakRepository;
import in.thebotcompany.sthcrm.gamification.repo.StreakQuotaRepository;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StreakService {

  private final ExecutiveStreakRepository streakRepository;
  private final StreakQuotaRepository quotaRepository;

  public StreakService(
      ExecutiveStreakRepository streakRepository, StreakQuotaRepository quotaRepository) {
    this.streakRepository = streakRepository;
    this.quotaRepository = quotaRepository;
  }

  @Transactional(readOnly = true)
  public List<StreakResponse> getMyStreaks(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    List<ExecutiveStreak> streaks =
        streakRepository.findByTenantIdAndUserIdAndDeletedAtIsNull(tenantId, userId);
    List<StreakQuota> quotas = quotaRepository.findByTenantIdAndDeletedAtIsNull(tenantId);

    Map<StreakType, Integer> quotaMap = new HashMap<>();
    for (StreakQuota q : quotas) {
      quotaMap.put(q.getStreakType(), q.getDailyQuota());
    }

    return streaks.stream()
        .map(s -> StreakResponse.fromEntity(s, quotaMap.getOrDefault(s.getStreakType(), 0)))
        .toList();
  }

  @Transactional
  public void recordDayMet(UUID tenantId, UUID userId, StreakType streakType, LocalDate date) {
    ExecutiveStreak streak =
        streakRepository
            .findByTenantIdAndUserIdAndStreakTypeAndDeletedAtIsNull(tenantId, userId, streakType)
            .orElseGet(() -> {
              ExecutiveStreak s = new ExecutiveStreak();
              s.setTenantId(tenantId);
              s.setUserId(userId);
              s.setStreakType(streakType);
              s.setCurrentCount(0);
              s.setLongestCount(0);
              return s;
            });

    // Only increment if this is the next consecutive day
    if (streak.getLastActivityDate() == null || streak.getLastActivityDate().isBefore(date)) {
      boolean isConsecutive =
          streak.getLastActivityDate() != null
              && streak.getLastActivityDate().plusDays(1).equals(date);

      if (isConsecutive) {
        streak.setCurrentCount(streak.getCurrentCount() + 1);
      } else {
        streak.setCurrentCount(1);
      }

      if (streak.getCurrentCount() > streak.getLongestCount()) {
        streak.setLongestCount(streak.getCurrentCount());
      }

      streak.setLastActivityDate(date);
      streakRepository.save(streak);
    }
  }

  @Transactional
  public void breakStreak(UUID tenantId, UUID userId, StreakType streakType) {
    streakRepository
        .findByTenantIdAndUserIdAndStreakTypeAndDeletedAtIsNull(tenantId, userId, streakType)
        .ifPresent(streak -> {
          streak.setCurrentCount(0);
          streakRepository.save(streak);
        });
  }
}
