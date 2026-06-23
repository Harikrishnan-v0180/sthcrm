package in.thebotcompany.sthcrm.ai.roleplay.repo;

import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayTurn;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RolePlayTurnRepository extends JpaRepository<RolePlayTurn, UUID> {

  List<RolePlayTurn> findBySessionIdOrderBySequenceNumber(UUID sessionId);

  Optional<RolePlayTurn> findBySessionIdAndIdempotencyKey(UUID sessionId, String idempotencyKey);

  @Query("SELECT COALESCE(MAX(t.sequenceNumber), 0) FROM RolePlayTurn t WHERE t.sessionId = :sessionId")
  int findMaxSequenceNumber(UUID sessionId);

  long countBySessionId(UUID sessionId);
}
