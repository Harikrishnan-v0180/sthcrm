package in.thebotcompany.sthcrm.ai.kb.repo;

import in.thebotcompany.sthcrm.ai.kb.entity.KbQueryLog;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface KbQueryLogRepository extends JpaRepository<KbQueryLog, UUID> {

  @Query(
      "SELECT q FROM KbQueryLog q WHERE q.tenantId = :tenantId AND q.projectId = :projectId"
          + " ORDER BY q.createdAt DESC")
  Page<KbQueryLog> findByTenantAndProject(UUID tenantId, UUID projectId, Pageable pageable);
}
