package in.thebotcompany.p2crm.ai.roleplay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CoachReflectionRequest(
    @NotBlank @Size(min = 1, max = 2000)
    String text,
    /** Optional EvaluationCategory.name() set by the UI when the employee taps a category button. */
    String requestedCategory,
    String source,  // BROWSER_SPEECH_RECOGNITION | TEXT_INPUT
    String idempotencyKey
) {}
