package in.thebotcompany.sthcrm.pipeline.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateStageRequest(
    @NotBlank String name,
    @NotBlank String displayName,
    int orderIndex,
    String color,
    Integer slaHours,
    boolean isWonStage,
    boolean isLostStage) {}
