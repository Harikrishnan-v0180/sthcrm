package in.thebotcompany.sthcrm.sources.dto;

import in.thebotcompany.sthcrm.sources.entity.AssigneeRule;
import in.thebotcompany.sthcrm.sources.entity.SourceType;

public record UpdateSourceRequest(
    String name,
    SourceType type,
    Boolean isActive,
    String fieldMappingJson,
    AssigneeRule defaultAssigneeRule) {}
