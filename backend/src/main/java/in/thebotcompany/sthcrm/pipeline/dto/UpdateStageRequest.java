package in.thebotcompany.sthcrm.pipeline.dto;

public record UpdateStageRequest(
    String displayName,
    Integer orderIndex,
    String color,
    Integer slaHours,
    Boolean isWonStage,
    Boolean isLostStage,
    Boolean isActive) {}
