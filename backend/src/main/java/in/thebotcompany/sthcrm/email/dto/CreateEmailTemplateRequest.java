package in.thebotcompany.sthcrm.email.dto;

import in.thebotcompany.sthcrm.email.entity.EmailTemplateCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateEmailTemplateRequest(
    @NotBlank String name,
    @NotNull EmailTemplateCategory category,
    @NotBlank String subjectTemplate,
    @NotBlank String htmlBodyTemplate,
    String textBodyTemplate,
    String variablesJson) {}
