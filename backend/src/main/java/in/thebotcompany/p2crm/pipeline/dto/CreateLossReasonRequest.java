package in.thebotcompany.p2crm.pipeline.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateLossReasonRequest(@NotBlank String name, String category) {}
