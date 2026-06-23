package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayEvidence;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePlayEvidenceRepository extends JpaRepository<RolePlayEvidence, UUID> {

  List<RolePlayEvidence> findByCategoryScoreIdOrderBySequenceNumber(UUID categoryScoreId);
}
