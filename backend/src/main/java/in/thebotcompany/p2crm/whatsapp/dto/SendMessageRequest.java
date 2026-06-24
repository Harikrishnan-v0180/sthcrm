package in.thebotcompany.p2crm.whatsapp.dto;

import in.thebotcompany.p2crm.whatsapp.entity.WhatsAppMessageType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record SendMessageRequest(
    @NotNull UUID leadId,
    @NotBlank String customerPhone,
    @NotBlank String content,
    WhatsAppMessageType messageType,
    String templateName,
    String templateVariablesJson,
    String mediaUrl,
    String mediaType) {}
