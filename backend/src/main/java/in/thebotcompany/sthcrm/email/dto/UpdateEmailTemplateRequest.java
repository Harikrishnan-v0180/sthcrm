package in.thebotcompany.sthcrm.email.dto;

import in.thebotcompany.sthcrm.email.entity.EmailTemplateCategory;

public record UpdateEmailTemplateRequest(
    String name,
    EmailTemplateCategory category,
    String subjectTemplate,
    String htmlBodyTemplate,
    String textBodyTemplate,
    String variablesJson,
    Boolean isActive) {}
