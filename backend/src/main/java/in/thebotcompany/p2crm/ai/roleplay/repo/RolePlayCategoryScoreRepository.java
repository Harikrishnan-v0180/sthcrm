package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayCategoryScore;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayCategoryScoreRepository extends JpaRepository<RolePlayCategoryScore, UUID> {

  List<RolePlayCategoryScore> findByEvaluationIdOrderByCategory(UUID evaluationId);

  List<RolePlayCategoryScore> findBySessionId(UUID sessionId);
}
