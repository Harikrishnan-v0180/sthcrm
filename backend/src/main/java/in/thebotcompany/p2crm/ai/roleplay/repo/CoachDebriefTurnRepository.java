package in.thebotcompany.p2crm.ai.roleplay.repo;

import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefTurn;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachDebriefTurnRepository extends JpaRepository<CoachDebriefTurn, UUID> {

  List<CoachDebriefTurn> findByDebriefSessionIdOrderBySequenceNumber(UUID debriefSessionId);

  Optional<CoachDebriefTurn> findByDebriefSessionIdAndIdempotencyKey(UUID debriefSessionId, String idempotencyKey);

  int countByDebriefSessionId(UUID debriefSessionId);
}
