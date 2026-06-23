package in.thebotcompany.sthcrm.ai.roleplay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SubmitTurnRequest(
    @NotBlank String text,
    String language,
    String source,
    @NotNull String idempotencyKey) {}
