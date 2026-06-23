package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayCategoryScore;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayCategoryScoreRepository extends JpaRepository<RolePlayCategoryScore, UUID> {

  List<RolePlayCategoryScore> findByEvaluationIdOrderByCategory(UUID evaluationId);

  List<RolePlayCategoryScore> findBySessionId(UUID sessionId);
}
