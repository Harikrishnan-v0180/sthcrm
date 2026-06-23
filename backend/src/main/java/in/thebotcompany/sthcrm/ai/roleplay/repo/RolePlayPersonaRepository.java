package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayPersona;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RolePlayPersonaRepository extends JpaRepository<RolePlayPersona, UUID> {

  @Query("SELECT p FROM RolePlayPersona p WHERE p.tenantId IS NULL OR p.tenantId = :tenantId ORDER BY p.sortOrder")
  List<RolePlayPersona> findAllForTenant(UUID tenantId);
}
