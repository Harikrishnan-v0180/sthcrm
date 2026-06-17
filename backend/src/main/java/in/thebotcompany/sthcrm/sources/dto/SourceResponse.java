package in.thebotcompany.sthcrm.sources.dto;

import in.thebotcompany.sthcrm.sources.entity.AssigneeRule;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.entity.SourceType;
import java.time.Instant;
import java.util.UUID;

public record SourceResponse(
    UUID id,
    String name,
    SourceType type,
    boolean isActive,
    UUID webhookToken,
    String webhookUrl,
    String fieldMappingJson,
    AssigneeRule defaultAssigneeRule,
    Instant createdAt,
    Instant updatedAt) {

  public static SourceResponse fromEntity(LeadSource s, String baseUrl) {
    String webhookUrl = baseUrl + "/api/v1/webhooks/leads/" + s.getWebhookToken();
    return new SourceResponse(
        s.getId(),
        s.getName(),
        s.getType(),
        s.isActive(),
        s.getWebhookToken(),
        webhookUrl,
        s.getFieldMappingJson(),
        s.getDefaultAssigneeRule(),
        s.getCreatedAt(),
        s.getUpdatedAt());
  }
}
