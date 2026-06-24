package in.thebotcompany.p2crm.auth.repo;

import in.thebotcompany.p2crm.auth.entity.SpeedAiConsentLog;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SpeedAiConsentLogRepository extends JpaRepository<SpeedAiConsentLog, UUID> {}
