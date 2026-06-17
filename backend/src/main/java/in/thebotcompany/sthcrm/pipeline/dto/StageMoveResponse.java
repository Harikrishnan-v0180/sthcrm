package in.thebotcompany.sthcrm.pipeline.dto;

import java.time.Instant;
import java.util.UUID;

public record StageMoveResponse(
    UUID leadId,
    String displayId,
    String fromStage,
    String toStage,
    Long timeInPreviousStageSec,
    Instant movedAt) {}
