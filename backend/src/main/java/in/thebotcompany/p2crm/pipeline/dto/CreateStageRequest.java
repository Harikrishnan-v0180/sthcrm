package in.thebotcompany.p2crm.pipeline.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateStageRequest(
    @NotBlank String name,
    @NotBlank String displayName,
    int orderIndex,
    String color,
    Integer slaHours,
    boolean isWonStage,
    boolean isLostStage) {}
