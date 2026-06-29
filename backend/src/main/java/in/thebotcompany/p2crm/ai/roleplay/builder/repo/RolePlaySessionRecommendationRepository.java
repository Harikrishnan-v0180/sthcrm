package in.thebotcompany.p2crm.ai.roleplay.builder.repo;

import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlaySessionRecommendation;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlaySessionRecommendationRepository
    extends JpaRepository<RolePlaySessionRecommendation, UUID> {

  Optional<RolePlaySessionRecommendation> findByBuilderRunId(UUID builderRunId);
}
