package in.thebotcompany.sthcrm.notifications.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.Notification;
import in.thebotcompany.sthcrm.notifications.entity.NotificationPreference;
import in.thebotcompany.sthcrm.notifications.repo.NotificationPreferenceRepository;
import in.thebotcompany.sthcrm.notifications.repo.NotificationRepository;
import in.thebotcompany.sthcrm.push.service.FcmPushService;
import java.util.HashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class NotificationConsumer {

  private static final Logger log = LoggerFactory.getLogger(NotificationConsumer.class);

  private final NotificationRepository notificationRepository;
  private final NotificationPreferenceRepository preferenceRepository;
  private final FcmPushService fcmPushService;

  public NotificationConsumer(
      NotificationRepository notificationRepository,
      NotificationPreferenceRepository preferenceRepository,
      FcmPushService fcmPushService) {
    this.notificationRepository = notificationRepository;
    this.preferenceRepository = preferenceRepository;
    this.fcmPushService = fcmPushService;
  }

  @RabbitListener(queues = RabbitMQConfig.NOTIFICATION_QUEUE)
  @Transactional
  public void processNotification(NotificationEvent event) {
    try {
      TenantContextHolder.setTenantId(event.tenantId());

      // Check if user has disabled in-app notifications for this type
      var preference =
          preferenceRepository
              .findByTenantIdAndUserIdAndType(event.tenantId(), event.userId(), event.type())
              .orElse(null);

      if (preference != null && !preference.isInApp()) {
        log.debug(
            "In-app notifications disabled for user {} type {}", event.userId(), event.type());
        return;
      }

      Notification notification = new Notification();
      notification.setTenantId(event.tenantId());
      notification.setUserId(event.userId());
      notification.setType(event.type());
      notification.setTitle(event.title());
      notification.setBody(event.body());
      notification.setEntityType(event.entityType());
      notification.setEntityId(event.entityId());

      notificationRepository.save(notification);

      log.info("Notification created for user {} type {}", event.userId(), event.type());

      // Mirror to FCM push. The payload carries entity refs so the mobile
      // app can deep-link from the tap. Fire-and-forget — failure to push
      // never blocks the in-app notification being written.
      Map<String, String> data = new HashMap<>();
      data.put("type", event.type());
      if (event.entityType() != null) data.put("entityType", event.entityType());
      if (event.entityId() != null) data.put("entityId", event.entityId().toString());
      fcmPushService.pushToUser(
          event.tenantId(), event.userId(), event.title(), event.body(), data);

    } catch (Exception e) {
      log.error(
          "Failed to process notification for user {} type {}",
          event.userId(),
          event.type(),
          e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
