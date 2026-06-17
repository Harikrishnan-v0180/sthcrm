package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.LeaderboardEntry;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface LeaderboardEntryRepository extends TenantAwareRepository<LeaderboardEntry> {

  @Query(
      "SELECT e FROM LeaderboardEntry e WHERE e.tenantId = :tenantId AND e.deletedAt IS NULL"
          + " AND e.configId = :configId AND e.cycleStart = :cycleStart"
          + " ORDER BY e.rank ASC")
  List<LeaderboardEntry> findRankings(UUID tenantId, UUID configId, LocalDate cycleStart);

  @Query(
      "SELECT e FROM LeaderboardEntry e WHERE e.tenantId = :tenantId AND e.deletedAt IS NULL"
          + " AND e.configId = :configId AND e.cycleStart = :cycleStart AND e.userId = :userId")
  Optional<LeaderboardEntry> findByConfigAndCycleAndUser(
      UUID tenantId, UUID configId, LocalDate cycleStart, UUID userId);

  @Query(
      "SELECT e FROM LeaderboardEntry e WHERE e.tenantId = :tenantId AND e.deletedAt IS NULL"
          + " AND e.userId = :userId AND e.cycleStart = :cycleStart"
          + " ORDER BY e.rank ASC")
  List<LeaderboardEntry> findByUserAndCycle(UUID tenantId, UUID userId, LocalDate cycleStart);
}
