package in.thebotcompany.sthcrm.workflow.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record WorkflowRuleRequest(
    @NotBlank @Size(max = 180) String name,
    String description,
    @NotBlank @Size(max = 60) String triggerEvent,
    /** JSON array of {field, op, value}. Empty array means "always match". */
    String conditionsJson,
    /** JSON array of {type, …action-specific keys}. */
    String actionsJson,
    Boolean enabled) {}
