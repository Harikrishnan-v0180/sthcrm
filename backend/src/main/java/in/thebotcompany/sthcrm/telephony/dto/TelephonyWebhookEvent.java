package in.thebotcompany.sthcrm.telephony.dto;

import java.util.UUID;

public record TelephonyWebhookEvent(
    UUID callLogId, String providerCallId, String eventType, String rawPayload, UUID tenantId) {}
