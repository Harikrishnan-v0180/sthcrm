package in.thebotcompany.sthcrm.pipeline.dto;

import in.thebotcompany.sthcrm.pipeline.entity.PipelineStage;
import java.util.UUID;

public record StageResponse(
    UUID id,
    String name,
    String displayName,
    int orderIndex,
    String color,
    Integer slaHours,
    boolean isWonStage,
    boolean isLostStage,
    boolean isActive) {

  public static StageResponse fromEntity(PipelineStage s) {
    return new StageResponse(
        s.getId(),
        s.getName(),
        s.getDisplayName(),
        s.getOrderIndex(),
        s.getColor(),
        s.getSlaHours(),
        s.isWonStage(),
        s.isLostStage(),
        s.isActive());
  }
}
