package in.thebotcompany.sthcrm.notifications.dto;

import java.util.UUID;

public record NotificationEvent(
    UUID tenantId,
    UUID userId,
    String type,
    String title,
    String body,
    String entityType,
    UUID entityId) {}
