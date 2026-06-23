package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayCategoryScore;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvaluation;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayEvaluationRepository extends JpaRepository<RolePlayEvaluation, UUID> {

  Optional<RolePlayEvaluation> findBySessionId(UUID sessionId);
}
