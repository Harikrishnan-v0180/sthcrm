package in.thebotcompany.p2crm.ai.mentor.repo;

import in.thebotcompany.p2crm.ai.mentor.entity.AiMentorSession;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AiMentorSessionRepository extends JpaRepository<AiMentorSession, UUID> {

  List<AiMentorSession> findByUserIdAndDeletedAtIsNullOrderByUpdatedAtDesc(UUID userId);
}
