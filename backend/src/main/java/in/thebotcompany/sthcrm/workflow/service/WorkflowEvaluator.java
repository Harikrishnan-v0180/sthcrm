package in.thebotcompany.sthcrm.workflow.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.workflow.entity.WorkflowRule;
import in.thebotcompany.sthcrm.workflow.event.WorkflowDomainEvent;
import in.thebotcompany.sthcrm.workflow.repo.WorkflowRuleRepository;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Listens to every {@link WorkflowDomainEvent} published by domain services,
 * loads matching rules for the tenant + trigger, evaluates conditions, and
 * dispatches to {@link RuleFirer} (which owns the per-rule transaction).
 *
 * <p>Runs asynchronously so a long-running action chain can't slow the
 * triggering request. Sets TenantContextHolder explicitly because @Async
 * runs on a different thread where the ThreadLocal would otherwise be empty
 * — without it every INSERT would fail the tenant_id NOT NULL constraint
 * and mark the outer transaction rollback-only.
 */
@Component
public class WorkflowEvaluator {

  private static final Logger log = LoggerFactory.getLogger(WorkflowEvaluator.class);

  private final WorkflowRuleRepository ruleRepo;
  private final RuleFirer ruleFirer;
  private final ObjectMapper mapper;

  public WorkflowEvaluator(
      WorkflowRuleRepository ruleRepo, RuleFirer ruleFirer, ObjectMapper mapper) {
    this.ruleRepo = ruleRepo;
    this.ruleFirer = ruleFirer;
    this.mapper = mapper;
  }

  /**
   * Fires after the triggering transaction commits, so any row this listener
   * reads (the new lead, the updated stage) is already visible. Without
   * AFTER_COMMIT the async thread races the writer and findById can return
   * empty — actions then silently no-op.
   */
  @Async
  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
  public void onEvent(WorkflowDomainEvent event) {
    TenantContextHolder.setTenantId(event.tenantId());
    try {
      List<WorkflowRule> rules =
          ruleRepo.findByTenantIdAndTriggerEventAndEnabledTrueOrderByCreatedAtAsc(
              event.tenantId(), event.triggerEvent());
      if (rules.isEmpty()) return;
      Map<String, Object> payload = event.payload();
      for (WorkflowRule rule : rules) {
        try {
          if (!ConditionMatcher.matches(rule.getConditionsJson(), payload, mapper)) continue;
          // Cross-bean call → Spring proxy → REQUIRES_NEW transaction fires.
          ruleFirer.fire(rule, payload, event.tenantId());
        } catch (Exception e) {
          log.warn(
              "Workflow rule {} ({}) failed: {}",
              rule.getId(),
              rule.getName(),
              e.getMessage());
        }
      }
    } catch (Exception e) {
      log.error("Workflow evaluator failed for {}: {}", event.triggerEvent(), e.getMessage());
    } finally {
      TenantContextHolder.clear();
    }
  }
}
