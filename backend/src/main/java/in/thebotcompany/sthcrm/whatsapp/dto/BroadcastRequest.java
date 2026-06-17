package in.thebotcompany.sthcrm.whatsapp.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record BroadcastRequest(
    @NotBlank @Size(max = 180) String name,
    @NotEmpty @Size(max = 1000) List<UUID> leadIds,
    @NotBlank @Size(max = 255) String templateName,
    List<String> variables,
    /** Required for templates with a media header (image / video / document). */
    @Size(max = 2048) String mediaUrl,
    /** Null → send immediately. Future Instant → persist and fire at that time. */
    Instant scheduledAt) {}
