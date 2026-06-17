package in.thebotcompany.sthcrm.workflow.event;

import java.util.Map;
import java.util.UUID;

/**
 * Marker interface for any domain event the workflow engine should consider.
 * Concrete events fill in the trigger-event discriminator and a small
 * payload map that conditions can match against.
 *
 * <p>Implementations stay deliberately minimal (records, no logic) so the
 * trigger-site code stays decoupled from the engine.
 */
public interface WorkflowDomainEvent {

  /** Tenant the event happened in — drives which rules apply. */
  UUID tenantId();

  /** Stable string discriminator stored in workflow_rules.trigger_event. */
  String triggerEvent();

  /** Optional context to match conditions and pass to actions (e.g. leadId). */
  Map<String, Object> payload();
}
