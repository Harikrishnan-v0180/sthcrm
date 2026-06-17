package in.thebotcompany.sthcrm.workflow.dto;

import in.thebotcompany.sthcrm.workflow.entity.WorkflowRule;
import java.time.Instant;
import java.util.UUID;

public record WorkflowRuleResponse(
    UUID id,
    String name,
    String description,
    String triggerEvent,
    String conditionsJson,
    String actionsJson,
    boolean enabled,
    UUID createdByUserId,
    Instant createdAt,
    Instant lastFiredAt,
    long fireCount) {

  public static WorkflowRuleResponse of(WorkflowRule r) {
    return new WorkflowRuleResponse(
        r.getId(),
        r.getName(),
        r.getDescription(),
        r.getTriggerEvent(),
        r.getConditionsJson(),
        r.getActionsJson(),
        r.isEnabled(),
        r.getCreatedByUserId(),
        r.getCreatedAt(),
        r.getLastFiredAt(),
        r.getFireCount());
  }
}
