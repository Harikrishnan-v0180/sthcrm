package in.thebotcompany.p2crm.ai.roleplay.builder.repo;

import in.thebotcompany.p2crm.ai.roleplay.builder.entity.RolePlaySkillSnapshot;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlaySkillSnapshotRepository
    extends JpaRepository<RolePlaySkillSnapshot, UUID> {

  List<RolePlaySkillSnapshot> findByBuilderRunIdOrderByScore(UUID builderRunId);
}
