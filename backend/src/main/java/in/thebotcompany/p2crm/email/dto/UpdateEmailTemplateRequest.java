package in.thebotcompany.p2crm.email.dto;

import in.thebotcompany.p2crm.email.entity.EmailTemplateCategory;

public record UpdateEmailTemplateRequest(
    String name,
    EmailTemplateCategory category,
    String subjectTemplate,
    String htmlBodyTemplate,
    String textBodyTemplate,
    String variablesJson,
    Boolean isActive) {}
