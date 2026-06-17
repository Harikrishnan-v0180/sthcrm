package in.thebotcompany.sthcrm.workflow.event;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public record LeadCreatedWorkflowEvent(UUID tenantId, UUID leadId, Map<String, Object> payload)
    implements WorkflowDomainEvent {

  public static final String TRIGGER = "lead.created";

  @Override
  public String triggerEvent() {
    return TRIGGER;
  }

  /** Convenience builder so trigger sites don't have to hand-roll the payload map. */
  public static LeadCreatedWorkflowEvent of(
      UUID tenantId,
      UUID leadId,
      String source,
      String currentStage,
      Long budgetMin,
      Long budgetMax,
      String temperature) {
    Map<String, Object> p = new LinkedHashMap<>();
    p.put("leadId", leadId);
    if (source != null) p.put("source", source);
    if (currentStage != null) p.put("stage", currentStage);
    if (budgetMin != null) p.put("budgetMin", budgetMin);
    if (budgetMax != null) p.put("budgetMax", budgetMax);
    if (temperature != null) p.put("temperature", temperature);
    return new LeadCreatedWorkflowEvent(tenantId, leadId, p);
  }
}
