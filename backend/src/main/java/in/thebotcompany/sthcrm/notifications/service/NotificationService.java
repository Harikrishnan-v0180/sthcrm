package in.thebotcompany.sthcrm.notifications.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.notifications.dto.NotificationPreferenceResponse;
import in.thebotcompany.sthcrm.notifications.dto.NotificationResponse;
import in.thebotcompany.sthcrm.notifications.dto.UnreadCountResponse;
import in.thebotcompany.sthcrm.notifications.dto.UpdatePreferencesRequest;
import in.thebotcompany.sthcrm.notifications.entity.Notification;
import in.thebotcompany.sthcrm.notifications.entity.NotificationPreference;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.repo.NotificationPreferenceRepository;
import in.thebotcompany.sthcrm.notifications.repo.NotificationRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

  private static final List<String> ALL_TYPES =
      List.of(
          NotificationType.LEAD_ASSIGNED,
          NotificationType.TASK_CREATED,
          NotificationType.VISIT_SCHEDULED,
          NotificationType.VISIT_COMPLETED);

  private final NotificationRepository notificationRepository;
  private final NotificationPreferenceRepository preferenceRepository;

  public NotificationService(
      NotificationRepository notificationRepository,
      NotificationPreferenceRepository preferenceRepository) {
    this.notificationRepository = notificationRepository;
    this.preferenceRepository = preferenceRepository;
  }

  @Transactional(readOnly = true)
  public Page<NotificationResponse> list(UUID userId, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return notificationRepository
        .findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId, userId, pageable)
        .map(NotificationResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public UnreadCountResponse unreadCount(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    long count = notificationRepository.countByTenantIdAndUserIdAndIsReadFalse(tenantId, userId);
    return new UnreadCountResponse(count);
  }

  @Transactional
  public void markAsRead(UUID notificationId, UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Notification notification =
        notificationRepository
            .findById(notificationId)
            .orElseThrow(
                () ->
                    new NotificationException("Notification not found", HttpStatus.NOT_FOUND));

    if (!notification.getTenantId().equals(tenantId)
        || !notification.getUserId().equals(userId)) {
      throw new NotificationException("Notification not found", HttpStatus.NOT_FOUND);
    }

    if (!notification.isRead()) {
      notification.setRead(true);
      notification.setReadAt(Instant.now());
      notificationRepository.save(notification);
    }
  }

  @Transactional
  public void markAllAsRead(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    notificationRepository.markAllAsReadByTenantIdAndUserId(tenantId, userId);
  }

  @Transactional(readOnly = true)
  public List<NotificationPreferenceResponse> getPreferences(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    List<NotificationPreference> existing = preferenceRepository.findByTenantIdAndUserId(tenantId, userId);

    Map<String, NotificationPreference> byType =
        existing.stream().collect(Collectors.toMap(NotificationPreference::getType, Function.identity()));

    List<NotificationPreferenceResponse> result = new ArrayList<>();
    for (String type : ALL_TYPES) {
      NotificationPreference pref = byType.get(type);
      if (pref != null) {
        result.add(NotificationPreferenceResponse.fromEntity(pref));
      } else {
        result.add(new NotificationPreferenceResponse(type, true, false));
      }
    }
    return result;
  }

  @Transactional
  public void snooze(UUID notificationId, UUID userId, String duration) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Notification notification = findOwned(notificationId, tenantId, userId);

    long hours =
        switch (duration) {
          case "1h" -> 1;
          case "4h" -> 4;
          case "24h" -> 24;
          default ->
              throw new NotificationException(
                  "Invalid duration: " + duration, HttpStatus.BAD_REQUEST);
        };

    notification.setSnoozedUntil(Instant.now().plusSeconds(hours * 3600));
    notificationRepository.save(notification);
  }

  @Transactional
  public void dismiss(UUID notificationId, UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Notification notification = findOwned(notificationId, tenantId, userId);
    notification.setDismissed(true);
    notificationRepository.save(notification);
  }

  private Notification findOwned(UUID notificationId, UUID tenantId, UUID userId) {
    Notification notification =
        notificationRepository
            .findById(notificationId)
            .orElseThrow(
                () -> new NotificationException("Notification not found", HttpStatus.NOT_FOUND));

    if (!notification.getTenantId().equals(tenantId)
        || !notification.getUserId().equals(userId)) {
      throw new NotificationException("Notification not found", HttpStatus.NOT_FOUND);
    }
    return notification;
  }

  @Transactional
  public List<NotificationPreferenceResponse> updatePreferences(
      UUID userId, UpdatePreferencesRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    for (UpdatePreferencesRequest.PreferenceItem item : request.preferences()) {
      NotificationPreference pref =
          preferenceRepository
              .findByTenantIdAndUserIdAndType(tenantId, userId, item.type())
              .orElse(null);

      if (pref == null) {
        pref = new NotificationPreference();
        pref.setTenantId(tenantId);
        pref.setUserId(userId);
        pref.setType(item.type());
      }

      pref.setInApp(item.inApp());
      pref.setEmail(item.email());
      preferenceRepository.save(pref);
    }

    return getPreferences(userId);
  }
}
