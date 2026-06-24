package in.thebotcompany.p2crm.sources.dto;

import in.thebotcompany.p2crm.sources.entity.AssigneeRule;
import in.thebotcompany.p2crm.sources.entity.SourceType;

public record UpdateSourceRequest(
    String name,
    SourceType type,
    Boolean isActive,
    String fieldMappingJson,
    AssigneeRule defaultAssigneeRule) {}
