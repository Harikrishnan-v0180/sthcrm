package in.thebotcompany.sthcrm.email.dto;

import java.util.UUID;

public record EmailWebhookEvent(
    UUID emailId,
    String providerMessageId,
    String eventType,
    String rawPayload,
    UUID tenantId) {}
