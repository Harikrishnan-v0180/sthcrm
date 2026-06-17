package in.thebotcompany.sthcrm.projects.service;

import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitStatusHistory;
import in.thebotcompany.sthcrm.projects.repo.UnitRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitStatusHistoryRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class UnitHoldReleaseJob {

  private static final Logger log = LoggerFactory.getLogger(UnitHoldReleaseJob.class);

  private final UnitRepository unitRepository;
  private final UnitStatusHistoryRepository statusHistoryRepository;

  public UnitHoldReleaseJob(
      UnitRepository unitRepository, UnitStatusHistoryRepository statusHistoryRepository) {
    this.unitRepository = unitRepository;
    this.statusHistoryRepository = statusHistoryRepository;
  }

  @Scheduled(fixedRate = 300_000)
  @Transactional
  public void releaseExpiredHolds() {
    Instant now = Instant.now();
    List<Unit> expiredUnits = unitRepository.findExpiredHolds(now);

    if (expiredUnits.isEmpty()) {
      return;
    }

    log.info("Releasing {} expired unit holds", expiredUnits.size());

    for (Unit unit : expiredUnits) {
      String fromStatus = unit.getStatus().name();
      unit.setStatus(UnitStatus.available);
      unit.setHeldByUserId(null);
      unit.setHeldUntil(null);
      unit.setHeldForLeadId(null);
      unitRepository.save(unit);

      UnitStatusHistory history = new UnitStatusHistory();
      history.setUnitId(unit.getId());
      history.setTenantId(unit.getTenantId());
      history.setFromStatus(fromStatus);
      history.setToStatus(UnitStatus.available.name());
      history.setChangedBy(null);
      history.setReason("Auto-released: hold expired at " + unit.getHeldUntil());
      statusHistoryRepository.save(history);

      log.info(
          "Released hold on unit {} (project={}, tenant={})",
          unit.getUnitNumber(),
          unit.getProjectId(),
          unit.getTenantId());
    }
  }
}
