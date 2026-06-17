package in.thebotcompany.sthcrm.workflow.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.workflow.entity.WorkflowRule;
import in.thebotcompany.sthcrm.workflow.repo.WorkflowRuleRepository;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Runs a single rule in its own transaction. Lives on a separate bean
 * (not on WorkflowEvaluator) so Spring's @Transactional proxy actually fires
 * — a self-call from the evaluator would bypass the proxy and silently
 * skip the new transaction boundary.
 */
@Component
public class RuleFirer {

  private final WorkflowRuleRepository ruleRepo;
  private final ActionExecutor actionExecutor;
  private final ObjectMapper mapper;

  public RuleFirer(
      WorkflowRuleRepository ruleRepo, ActionExecutor actionExecutor, ObjectMapper mapper) {
    this.ruleRepo = ruleRepo;
    this.actionExecutor = actionExecutor;
    this.mapper = mapper;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void fire(WorkflowRule rule, Map<String, Object> payload, UUID tenantId)
      throws Exception {
    JsonNode actions = mapper.readTree(rule.getActionsJson());
    if (actions.isArray()) {
      for (JsonNode action : actions) {
        actionExecutor.execute(action, payload, tenantId);
      }
    }
    rule.setLastFiredAt(Instant.now());
    rule.setFireCount(rule.getFireCount() + 1);
    ruleRepo.save(rule);
  }
}
