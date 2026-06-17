package in.thebotcompany.sthcrm.workflow.event;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public record LeadStageChangedWorkflowEvent(UUID tenantId, UUID leadId, Map<String, Object> payload)
    implements WorkflowDomainEvent {

  public static final String TRIGGER = "lead.stage_changed";

  @Override
  public String triggerEvent() {
    return TRIGGER;
  }

  public static LeadStageChangedWorkflowEvent of(
      UUID tenantId,
      UUID leadId,
      String fromStage,
      String toStage,
      UUID changedByUserId,
      Integer score) {
    Map<String, Object> p = new LinkedHashMap<>();
    p.put("leadId", leadId);
    p.put("fromStage", fromStage);
    p.put("toStage", toStage);
    if (changedByUserId != null) p.put("changedByUserId", changedByUserId);
    if (score != null) p.put("score", score);
    return new LeadStageChangedWorkflowEvent(tenantId, leadId, p);
  }
}
