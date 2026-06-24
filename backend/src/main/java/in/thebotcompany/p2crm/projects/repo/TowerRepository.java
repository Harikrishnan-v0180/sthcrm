package in.thebotcompany.p2crm.projects.repo;

import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import in.thebotcompany.p2crm.projects.entity.Tower;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface TowerRepository extends TenantAwareRepository<Tower> {

  @Query(
      "SELECT t FROM Tower t WHERE t.projectId = :projectId AND t.tenantId = :tenantId"
          + " AND t.deletedAt IS NULL")
  List<Tower> findAllByProjectIdAndTenantId(UUID projectId, UUID tenantId);
}
