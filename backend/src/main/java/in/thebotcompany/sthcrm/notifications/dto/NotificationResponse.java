package in.thebotcompany.sthcrm.notifications.dto;

import in.thebotcompany.sthcrm.notifications.entity.Notification;
import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
    UUID id,
    String type,
    String title,
    String body,
    String entityType,
    UUID entityId,
    boolean isRead,
    Instant readAt,
    Instant snoozedUntil,
    boolean isDismissed,
    Instant createdAt) {

  public static NotificationResponse fromEntity(Notification n) {
    return new NotificationResponse(
        n.getId(),
        n.getType(),
        n.getTitle(),
        n.getBody(),
        n.getEntityType(),
        n.getEntityId(),
        n.isRead(),
        n.getReadAt(),
        n.getSnoozedUntil(),
        n.isDismissed(),
        n.getCreatedAt());
  }
}
