package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayRecommendedResponse;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayRecommendedResponseRepository
    extends JpaRepository<RolePlayRecommendedResponse, UUID> {

  List<RolePlayRecommendedResponse> findByEvaluationIdOrderByTurnSequence(UUID evaluationId);
}
