package in.thebotcompany.p2crm.whatsapp.dto;

import java.util.UUID;

public record WhatsAppWebhookEvent(
    UUID messageId, String providerMessageId, String eventType, String rawPayload, UUID tenantId) {}
