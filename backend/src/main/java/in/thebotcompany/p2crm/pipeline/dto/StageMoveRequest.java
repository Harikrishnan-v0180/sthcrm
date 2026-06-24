package in.thebotcompany.p2crm.pipeline.dto;

import in.thebotcompany.p2crm.leads.entity.LeadStage;
import jakarta.validation.constraints.NotNull;

public record StageMoveRequest(@NotNull LeadStage toStage, String reason) {}
