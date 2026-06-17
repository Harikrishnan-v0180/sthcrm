package in.thebotcompany.sthcrm.ai.analysis.repo;

import in.thebotcompany.sthcrm.ai.analysis.entity.CallAiAnalysis;
import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface CallAiAnalysisRepository extends TenantAwareRepository<CallAiAnalysis> {

  Optional<CallAiAnalysis> findByCallLogIdAndDeletedAtIsNull(UUID callLogId);

  @Query(
      "SELECT AVG(a.qualityScore) FROM CallAiAnalysis a "
          + "WHERE a.tenantId = :tenantId AND a.deletedAt IS NULL "
          + "AND a.callLogId IN ("
          + "  SELECT c.id FROM CallLog c WHERE c.executiveUserId = :executiveUserId AND c.deletedAt"
          + " IS NULL"
          + ")")
  Double findAverageQualityByExecutive(UUID tenantId, UUID executiveUserId);
}
