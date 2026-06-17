package in.thebotcompany.sthcrm.telephony.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

/**
 * Click-to-call payload. Used by both the per-lead call button (legacy path)
 * and the unified dialer page.
 *
 * <p>Send either {@code leadId} (legacy lead-scoped call) OR {@code contactType +
 * contactId + contactName} (any contact — lead, channel partner, or team user).
 * The service rejects requests with neither.
 */
public record ClickToCallRequest(
    UUID leadId,
    /** "lead" | "channel_partner" | "user". Optional when leadId is provided. */
    String contactType,
    UUID contactId,
    String contactName,
    @NotBlank String customerPhone,
    String executivePhone) {}
