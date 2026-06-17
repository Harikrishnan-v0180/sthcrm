package in.thebotcompany.sthcrm.ai.transcription.repo;

import in.thebotcompany.sthcrm.ai.transcription.entity.CallTranscript;
import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface CallTranscriptRepository extends TenantAwareRepository<CallTranscript> {

  Optional<CallTranscript> findByCallLogIdAndDeletedAtIsNull(UUID callLogId);
}
