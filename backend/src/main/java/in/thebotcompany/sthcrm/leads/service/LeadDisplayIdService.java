package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.leads.entity.LeadDisplayIdSequence;
import in.thebotcompany.sthcrm.leads.repo.LeadDisplayIdSequenceRepository;
import java.time.Year;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeadDisplayIdService {

  private final LeadDisplayIdSequenceRepository sequenceRepository;

  public LeadDisplayIdService(LeadDisplayIdSequenceRepository sequenceRepository) {
    this.sequenceRepository = sequenceRepository;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public String generateDisplayId(UUID tenantId) {
    int year = Year.now().getValue();

    LeadDisplayIdSequence seq =
        sequenceRepository
            .findForUpdate(tenantId, year)
            .orElseGet(
                () -> {
                  LeadDisplayIdSequence newSeq = new LeadDisplayIdSequence();
                  newSeq.setTenantId(tenantId);
                  newSeq.setYear(year);
                  newSeq.setNextVal(1);
                  return sequenceRepository.save(newSeq);
                });

    long val = seq.getNextVal();
    seq.setNextVal(val + 1);
    sequenceRepository.save(seq);

    return String.format("LEAD-%d-%05d", year, val);
  }
}
