package in.thebotcompany.p2crm.ai.roleplay.builder.repo;

import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlayDetectedWeakness;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayDetectedWeaknessRepository
    extends JpaRepository<RolePlayDetectedWeakness, UUID> {

  List<RolePlayDetectedWeakness> findByBuilderRunIdOrderByRankAsc(UUID builderRunId);
}
