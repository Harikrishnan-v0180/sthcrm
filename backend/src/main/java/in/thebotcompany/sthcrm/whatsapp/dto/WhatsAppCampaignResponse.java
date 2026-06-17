package in.thebotcompany.sthcrm.whatsapp.dto;

import in.thebotcompany.sthcrm.whatsapp.entity.CampaignStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppCampaign;
import java.time.Instant;
import java.util.UUID;

public record WhatsAppCampaignResponse(
    UUID id,
    UUID tenantId,
    String name,
    UUID templateId,
    String templateName,
    String audienceFilterJson,
    Integer audienceCount,
    CampaignStatus status,
    Instant scheduledAt,
    Instant startedAt,
    Instant completedAt,
    Integer statsSent,
    Integer statsDelivered,
    Integer statsRead,
    Integer statsReplied,
    Integer statsFailed,
    UUID createdByUserId,
    Instant createdAt,
    Instant updatedAt) {

  public static WhatsAppCampaignResponse fromEntity(WhatsAppCampaign c, String templateName) {
    return new WhatsAppCampaignResponse(
        c.getId(),
        c.getTenantId(),
        c.getName(),
        c.getTemplateId(),
        templateName,
        c.getAudienceFilterJson(),
        c.getAudienceCount(),
        c.getStatus(),
        c.getScheduledAt(),
        c.getStartedAt(),
        c.getCompletedAt(),
        c.getStatsSent(),
        c.getStatsDelivered(),
        c.getStatsRead(),
        c.getStatsReplied(),
        c.getStatsFailed(),
        c.getCreatedByUserId(),
        c.getCreatedAt(),
        c.getUpdatedAt());
  }
}
