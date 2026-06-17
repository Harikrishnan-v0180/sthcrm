package in.thebotcompany.sthcrm.workflow.repo;

import in.thebotcompany.sthcrm.workflow.entity.WorkflowRule;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowRuleRepository extends JpaRepository<WorkflowRule, UUID> {

  List<WorkflowRule> findByTenantIdAndTriggerEventAndEnabledTrueOrderByCreatedAtAsc(
      UUID tenantId, String triggerEvent);

  List<WorkflowRule> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);

  Optional<WorkflowRule> findByIdAndTenantId(UUID id, UUID tenantId);
}
