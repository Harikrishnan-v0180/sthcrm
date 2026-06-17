package in.thebotcompany.sthcrm.ai.mentor.repo;

import in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorMessage;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AiMentorMessageRepository extends JpaRepository<AiMentorMessage, UUID> {

  List<AiMentorMessage> findBySessionIdOrderByCreatedAt(UUID sessionId);
}
