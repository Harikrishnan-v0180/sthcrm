package in.thebotcompany.p2crm.email.dto;

import in.thebotcompany.p2crm.email.entity.EmailTemplateCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record SendEmailRequest(
    @NotNull UUID leadId,
    @NotBlank String toEmail,
    @NotBlank String subject,
    @NotBlank String htmlBody,
    String textBody,
    UUID templateId,
    String templateVariablesJson) {}
