package in.thebotcompany.sthcrm.common.repository;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;

/**
 * Base repository for tenant-aware entities. Provides queries filtered by both tenant and soft
 * delete.
 */
@NoRepositoryBean
public interface TenantAwareRepository<T extends TenantAwareEntity>
    extends SoftDeleteRepository<T> {

  @Query("SELECT e FROM #{#entityName} e WHERE e.tenantId = :tenantId AND e.deletedAt IS NULL")
  List<T> findAllByTenantId(UUID tenantId);

  @Query(
      "SELECT e FROM #{#entityName} e WHERE e.id = :id AND e.tenantId = :tenantId AND e.deletedAt"
          + " IS NULL")
  Optional<T> findByIdAndTenantId(UUID id, UUID tenantId);
}
