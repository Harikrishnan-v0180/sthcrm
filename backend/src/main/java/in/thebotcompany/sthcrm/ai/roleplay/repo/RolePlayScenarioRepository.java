package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayScenario;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RolePlayScenarioRepository extends JpaRepository<RolePlayScenario, UUID> {

  @Query("SELECT s FROM RolePlayScenario s WHERE s.tenantId IS NULL OR s.tenantId = :tenantId ORDER BY s.sortOrder")
  List<RolePlayScenario> findAllForTenant(UUID tenantId);
}
