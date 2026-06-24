package in.thebotcompany.p2crm.ai.kb.repo;

import in.thebotcompany.p2crm.ai.kb.entity.DocumentStatus;
import in.thebotcompany.p2crm.ai.kb.entity.KbDocument;
import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;

public interface KbDocumentRepository extends TenantAwareRepository<KbDocument> {

  @Query(
      "SELECT d FROM KbDocument d WHERE d.tenantId = :tenantId AND d.projectId = :projectId"
          + " AND d.deletedAt IS NULL ORDER BY d.createdAt DESC")
  Page<KbDocument> findByTenantAndProject(UUID tenantId, UUID projectId, Pageable pageable);

  @Query(
      "SELECT d FROM KbDocument d WHERE d.tenantId = :tenantId AND d.projectId = :projectId"
          + " AND d.status = :status AND d.deletedAt IS NULL")
  List<KbDocument> findByTenantAndProjectAndStatus(
      UUID tenantId, UUID projectId, DocumentStatus status);
}
