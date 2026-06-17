package in.thebotcompany.sthcrm.notifications.service;

import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.repo.NotificationRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class NudgeService {

  private static final Logger log = LoggerFactory.getLogger(NudgeService.class);
  private static final int DEDUP_HOURS = 24;

  private final NotificationRepository notificationRepository;
  private final NotificationEventPublisher eventPublisher;

  public NudgeService(
      NotificationRepository notificationRepository,
      NotificationEventPublisher eventPublisher) {
    this.notificationRepository = notificationRepository;
    this.eventPublisher = eventPublisher;
  }

  public void createNudge(
      UUID tenantId,
      UUID userId,
      String type,
      String title,
      String body,
      String entityType,
      UUID entityId) {

    Instant dedupCutoff = Instant.now().minus(DEDUP_HOURS, ChronoUnit.HOURS);

    if (entityId != null
        && notificationRepository.existsByTenantIdAndUserIdAndTypeAndEntityIdAndCreatedAtAfter(
            tenantId, userId, type, entityId, dedupCutoff)) {
      log.debug("Skipping duplicate nudge {} for user {} entity {}", type, userId, entityId);
      return;
    }

    eventPublisher.publish(
        new NotificationEvent(tenantId, userId, type, title, body, entityType, entityId));
  }
}
