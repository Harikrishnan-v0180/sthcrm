package in.thebotcompany.sthcrm.whatsapp.dto;

import in.thebotcompany.sthcrm.whatsapp.entity.BroadcastStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppBroadcast;
import java.time.Instant;
import java.util.UUID;

public record BroadcastResponse(
    UUID id,
    String name,
    String templateName,
    String mediaUrl,
    BroadcastStatus status,
    Instant scheduledAt,
    Instant startedAt,
    Instant completedAt,
    int totalCount,
    int sentCount,
    int skippedCount,
    int failedCount,
    Instant createdAt) {

  public static BroadcastResponse of(WhatsAppBroadcast b) {
    return new BroadcastResponse(
        b.getId(),
        b.getName(),
        b.getTemplateName(),
        b.getMediaUrl(),
        b.getStatus(),
        b.getScheduledAt(),
        b.getStartedAt(),
        b.getCompletedAt(),
        b.getTotalCount(),
        b.getSentCount(),
        b.getSkippedCount(),
        b.getFailedCount(),
        b.getCreatedAt());
  }
}
