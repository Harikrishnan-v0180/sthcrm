package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.whatsapp.entity.BroadcastStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppBroadcast;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppBroadcastRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Polls for due scheduled broadcasts every 60 seconds and dispatches them via
 * {@link WhatsAppService#executeScheduledBroadcast}.
 *
 * <p>Polling cadence is intentional: this is for "send Friday at 10am" style
 * jobs, not sub-second delivery. A 60s window also keeps DB load trivial.
 *
 * <p>Single-instance assumption: we only run one backend container. If we
 * scale out, add row-level locking (SELECT ... FOR UPDATE SKIP LOCKED) or a
 * leader-election lock so two pollers don't double-fire the same row.
 */
@Component
public class BroadcastScheduler {

  private static final Logger log = LoggerFactory.getLogger(BroadcastScheduler.class);

  private final WhatsAppBroadcastRepository repo;
  private final WhatsAppService whatsAppService;

  public BroadcastScheduler(WhatsAppBroadcastRepository repo, WhatsAppService whatsAppService) {
    this.repo = repo;
    this.whatsAppService = whatsAppService;
  }

  @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
  public void fireDueBroadcasts() {
    List<WhatsAppBroadcast> due = repo.findDue(BroadcastStatus.scheduled, Instant.now());
    if (due.isEmpty()) return;
    log.info("BroadcastScheduler: dispatching {} due broadcast(s)", due.size());
    for (WhatsAppBroadcast b : due) {
      try {
        whatsAppService.executeScheduledBroadcast(b);
      } catch (Exception e) {
        log.error(
            "BroadcastScheduler: failed to fire broadcast {}: {}", b.getId(), e.getMessage());
      }
    }
  }
}
