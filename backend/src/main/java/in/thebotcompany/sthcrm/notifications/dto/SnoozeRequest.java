package in.thebotcompany.sthcrm.notifications.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record SnoozeRequest(
    @NotBlank @Pattern(regexp = "1h|4h|24h", message = "Duration must be 1h, 4h, or 24h")
        String duration) {}
