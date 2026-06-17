package in.thebotcompany.sthcrm.gamification.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.gamification.entity.RecognitionPost;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface RecognitionPostRepository extends TenantAwareRepository<RecognitionPost> {

  @Query(
      "SELECT r FROM RecognitionPost r WHERE r.tenantId = :tenantId AND r.deletedAt IS NULL"
          + " ORDER BY r.createdAt DESC")
  Page<RecognitionPost> findByTenantIdPaged(UUID tenantId, Pageable pageable);
}
