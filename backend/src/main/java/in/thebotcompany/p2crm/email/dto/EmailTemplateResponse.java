package in.thebotcompany.p2crm.email.dto;

import in.thebotcompany.p2crm.email.entity.EmailTemplate;
import in.thebotcompany.p2crm.email.entity.EmailTemplateCategory;
import java.time.Instant;
import java.util.UUID;

public record EmailTemplateResponse(
    UUID id,
    UUID tenantId,
    String name,
    EmailTemplateCategory category,
    String subjectTemplate,
    String htmlBodyTemplate,
    String textBodyTemplate,
    String variablesJson,
    boolean isActive,
    Instant createdAt,
    Instant updatedAt) {

  public static EmailTemplateResponse fromEntity(EmailTemplate t) {
    return new EmailTemplateResponse(
        t.getId(),
        t.getTenantId(),
        t.getName(),
        t.getCategory(),
        t.getSubjectTemplate(),
        t.getHtmlBodyTemplate(),
        t.getTextBodyTemplate(),
        t.getVariablesJson(),
        t.isActive(),
        t.getCreatedAt(),
        t.getUpdatedAt());
  }
}
