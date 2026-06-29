package in.thebotcompany.p2crm.ai.roleplay.builder.repo;

import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlayBuilderRun;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayBuilderRunRepository extends JpaRepository<RolePlayBuilderRun, UUID> {

  Optional<RolePlayBuilderRun> findByIdAndTenantId(UUID id, UUID tenantId);

  Optional<RolePlayBuilderRun> findByTenantIdAndEmployeeIdAndIdempotencyKey(
      UUID tenantId, UUID employeeId, String idempotencyKey);
}
