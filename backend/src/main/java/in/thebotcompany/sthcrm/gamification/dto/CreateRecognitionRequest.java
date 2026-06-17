package in.thebotcompany.sthcrm.gamification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateRecognitionRequest(
    @NotNull UUID executiveUserId,
    @NotBlank String message) {}
