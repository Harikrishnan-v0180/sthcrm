package in.thebotcompany.sthcrm.auth.repo;

import in.thebotcompany.sthcrm.auth.entity.SpeedAiConsentLog;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SpeedAiConsentLogRepository extends JpaRepository<SpeedAiConsentLog, UUID> {}
