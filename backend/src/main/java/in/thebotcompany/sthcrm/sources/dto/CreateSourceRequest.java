package in.thebotcompany.sthcrm.sources.dto;

import in.thebotcompany.sthcrm.sources.entity.AssigneeRule;
import in.thebotcompany.sthcrm.sources.entity.SourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateSourceRequest(
    @NotBlank String name,
    @NotNull SourceType type,
    Boolean isActive,
    String fieldMappingJson,
    AssigneeRule defaultAssigneeRule) {}
