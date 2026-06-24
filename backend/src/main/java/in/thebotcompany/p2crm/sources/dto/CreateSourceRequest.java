package in.thebotcompany.p2crm.sources.dto;

import in.thebotcompany.p2crm.sources.entity.AssigneeRule;
import in.thebotcompany.p2crm.sources.entity.SourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateSourceRequest(
    @NotBlank String name,
    @NotNull SourceType type,
    Boolean isActive,
    String fieldMappingJson,
    AssigneeRule defaultAssigneeRule) {}
