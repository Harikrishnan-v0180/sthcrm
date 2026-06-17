package in.thebotcompany.sthcrm.whatsapp.dto;

import in.thebotcompany.sthcrm.whatsapp.entity.TemplateCategory;
import in.thebotcompany.sthcrm.whatsapp.entity.TemplateMetaStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppTemplate;
import java.time.Instant;
import java.util.UUID;

public record WhatsAppTemplateResponse(
    UUID id,
    UUID tenantId,
    String name,
    TemplateCategory category,
    String language,
    String bodyText,
    String variablesJson,
    TemplateMetaStatus metaStatus,
    String metaTemplateId,
    boolean hasLiveCampaign,
    Instant submittedAt,
    Instant approvedAt,
    Instant createdAt,
    Instant updatedAt) {

  public static WhatsAppTemplateResponse fromEntity(WhatsAppTemplate t) {
    return new WhatsAppTemplateResponse(
        t.getId(),
        t.getTenantId(),
        t.getName(),
        t.getCategory(),
        t.getLanguage(),
        t.getBodyText(),
        t.getVariablesJson(),
        t.getMetaStatus(),
        t.getMetaTemplateId(),
        t.isHasLiveCampaign(),
        t.getSubmittedAt(),
        t.getApprovedAt(),
        t.getCreatedAt(),
        t.getUpdatedAt());
  }
}
