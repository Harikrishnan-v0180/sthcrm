package in.thebotcompany.p2crm.ai.kb.dto;

import jakarta.validation.constraints.NotBlank;

public record KbFeedbackRequest(@NotBlank String feedback, String feedbackText) {}
