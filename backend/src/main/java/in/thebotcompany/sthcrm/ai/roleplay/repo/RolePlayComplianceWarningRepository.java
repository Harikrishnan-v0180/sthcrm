package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayComplianceWarning;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayComplianceWarningRepository
    extends JpaRepository<RolePlayComplianceWarning, UUID> {

  List<RolePlayComplianceWarning> findByEvaluationIdOrderByCreatedAt(UUID evaluationId);
}
