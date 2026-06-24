package in.thebotcompany.p2crm.whatsapp.dto;

import in.thebotcompany.p2crm.whatsapp.entity.TemplateCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateTemplateRequest(
    @NotBlank String name,
    @NotNull TemplateCategory category,
    String language,
    @NotBlank String bodyText,
    String variablesJson) {}
