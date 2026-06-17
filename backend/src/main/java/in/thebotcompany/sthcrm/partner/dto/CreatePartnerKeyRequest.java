package in.thebotcompany.sthcrm.partner.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public record CreatePartnerKeyRequest(
    @NotBlank @Size(max = 120) String name,
    /** Which user this key should impersonate (audit trails point at them). Defaults to the creator. */
    UUID actsAsUserId,
    /** Scopes — e.g. ["read"], ["read","write"]. */
    String[] scopes,
    Integer rateLimitPerMin,
    Instant expiresAt) {}
