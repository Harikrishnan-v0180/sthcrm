package in.thebotcompany.sthcrm.common.repository;

import in.thebotcompany.sthcrm.common.entity.BaseEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;

/**
 * Base repository that filters out soft-deleted records by default. Extend this instead of
 * JpaRepository for entities with soft delete.
 */
@NoRepositoryBean
public interface SoftDeleteRepository<T extends BaseEntity> extends JpaRepository<T, UUID> {

  @Query("SELECT e FROM #{#entityName} e WHERE e.deletedAt IS NULL")
  List<T> findAllActive();

  @Query("SELECT e FROM #{#entityName} e WHERE e.id = :id AND e.deletedAt IS NULL")
  Optional<T> findActiveById(UUID id);

  @Query("SELECT e FROM #{#entityName} e WHERE e.deletedAt IS NOT NULL")
  List<T> findAllDeleted();
}
