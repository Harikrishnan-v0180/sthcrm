package in.thebotcompany.p2crm.ai.roleplay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record RetryAttemptRequest(
    @NotNull
    UUID originalRoleplayTurnId,
    @NotBlank @Size(min = 1, max = 2000)
    String improvedResponse,
    String idempotencyKey
) {}
