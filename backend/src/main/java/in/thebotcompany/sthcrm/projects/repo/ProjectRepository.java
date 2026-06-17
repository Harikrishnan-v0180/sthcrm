package in.thebotcompany.sthcrm.projects.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface ProjectRepository extends TenantAwareRepository<Project> {

  /**
   * Lists projects honoring an optional status filter and an "archived only" toggle. When {@code
   * archivedOnly = false} we return only live (non-archived) rows; when {@code true} we return only
   * archived rows. Soft-deleted rows are always excluded.
   */
  @Query(
      "SELECT p FROM Project p WHERE p.tenantId = :tenantId AND p.deletedAt IS NULL"
          + " AND ((:archivedOnly = FALSE AND p.archivedAt IS NULL)"
          + "      OR (:archivedOnly = TRUE AND p.archivedAt IS NOT NULL))"
          + " AND (:status IS NULL OR p.status = :status)")
  Page<Project> findAllByTenantIdAndOptionalStatus(
      UUID tenantId, ProjectStatus status, boolean archivedOnly, Pageable pageable);

  @Query(
      "SELECT p FROM Project p WHERE p.tenantId = :tenantId AND p.code = :code"
          + " AND p.deletedAt IS NULL")
  Optional<Project> findByTenantIdAndCode(UUID tenantId, String code);
}
