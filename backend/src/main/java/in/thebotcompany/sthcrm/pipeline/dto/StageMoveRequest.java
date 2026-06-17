package in.thebotcompany.sthcrm.pipeline.dto;

import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import jakarta.validation.constraints.NotNull;

public record StageMoveRequest(@NotNull LeadStage toStage, String reason) {}
