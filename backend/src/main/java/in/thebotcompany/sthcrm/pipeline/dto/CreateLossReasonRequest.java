package in.thebotcompany.sthcrm.pipeline.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateLossReasonRequest(@NotBlank String name, String category) {}
