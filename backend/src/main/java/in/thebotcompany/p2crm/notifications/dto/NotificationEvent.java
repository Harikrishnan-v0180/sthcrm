package in.thebotcompany.p2crm.notifications.dto;

import java.util.UUID;

public record NotificationEvent(
    UUID tenantId,
    UUID userId,
    String type,
    String title,
    String body,
    String entityType,
    UUID entityId) {}
