package in.thebotcompany.sthcrm.pipeline.repo;

import in.thebotcompany.sthcrm.pipeline.entity.LeadStageHistory;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadStageHistoryRepository extends JpaRepository<LeadStageHistory, UUID> {

  Optional<LeadStageHistory> findTopByLeadIdOrderByMovedAtDesc(UUID leadId);

  List<LeadStageHistory> findByLeadIdOrderByMovedAtAsc(UUID leadId);

  long countByTenantIdAndToStage(UUID tenantId, String stage);

  @Query(
      "SELECT AVG(h.timeInPreviousStageSec) FROM LeadStageHistory h"
          + " WHERE h.tenantId = :tenantId AND h.toStage = :stage"
          + " AND h.timeInPreviousStageSec IS NOT NULL")
  Double avgTimeInStage(UUID tenantId, String stage);

  @Query(
      "SELECT AVG(h.timeInPreviousStageSec) FROM LeadStageHistory h"
          + " WHERE h.tenantId = :tenantId AND h.toStage = :stage"
          + " AND h.timeInPreviousStageSec IS NOT NULL"
          + " AND h.movedAt >= :from AND h.movedAt <= :to")
  Double avgTimeInStageInRange(UUID tenantId, String stage, Instant from, Instant to);

  // ── Dashboard aggregation queries ──────────────────────────────────────

  @Query(
      "SELECT h.reason, COUNT(h) FROM LeadStageHistory h"
          + " WHERE h.tenantId = :tenantId"
          + " AND h.toStage = 'lost'"
          + " AND h.movedAt >= :from"
          + " GROUP BY h.reason ORDER BY COUNT(h) DESC")
  List<Object[]> countLossReasons(UUID tenantId, Instant from);

  // ── Gamification queries ───────────────────────────────────────────────

  @Query(
      "SELECT COUNT(h) FROM LeadStageHistory h"
          + " WHERE h.tenantId = :tenantId"
          + " AND h.movedByUserId = :userId"
          + " AND h.toStage = :toStage"
          + " AND h.movedAt >= :from AND h.movedAt <= :to")
  long countByUserAndStageInRange(UUID tenantId, UUID userId, String toStage, Instant from, Instant to);
}
