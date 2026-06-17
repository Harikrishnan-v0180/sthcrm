package in.thebotcompany.sthcrm.workflow.service;

import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.workflow.dto.WorkflowRuleRequest;
import in.thebotcompany.sthcrm.workflow.dto.WorkflowRuleResponse;
import in.thebotcompany.sthcrm.workflow.entity.WorkflowRule;
import in.thebotcompany.sthcrm.workflow.repo.WorkflowRuleRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkflowRuleService {

  /** Triggers the engine currently knows how to publish. Used to validate requests. */
  private static final List<String> SUPPORTED_TRIGGERS =
      List.of(
          "lead.created",
          "lead.stage_changed",
          // The rest accept rules now but won't fire until the corresponding
          // domain service publishes the event. Flagged in the admin UI so
          // an operator knows the rule is "armed but waiting".
          "visit.completed",
          "task.overdue",
          "call.completed",
          "whatsapp.received");

  private final WorkflowRuleRepository repo;

  public WorkflowRuleService(WorkflowRuleRepository repo) {
    this.repo = repo;
  }

  @Transactional
  public WorkflowRuleResponse create(WorkflowRuleRequest req, UUID currentUserId) {
    if (!SUPPORTED_TRIGGERS.contains(req.triggerEvent())) {
      throw new AiException(
          "Unsupported trigger: " + req.triggerEvent(), HttpStatus.BAD_REQUEST);
    }
    WorkflowRule r = new WorkflowRule();
    r.setName(req.name());
    r.setDescription(req.description());
    r.setTriggerEvent(req.triggerEvent());
    r.setConditionsJson(req.conditionsJson() == null ? "[]" : req.conditionsJson());
    r.setActionsJson(req.actionsJson() == null ? "[]" : req.actionsJson());
    if (req.enabled() != null) r.setEnabled(req.enabled());
    r.setCreatedByUserId(currentUserId);
    return WorkflowRuleResponse.of(repo.save(r));
  }

  @Transactional(readOnly = true)
  public List<WorkflowRuleResponse> list() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return repo.findByTenantIdOrderByCreatedAtDesc(tenantId).stream()
        .map(WorkflowRuleResponse::of)
        .toList();
  }

  @Transactional
  public WorkflowRuleResponse update(UUID id, WorkflowRuleRequest req) {
    UUID tenantId = TenantContextHolder.getTenantId();
    WorkflowRule r =
        repo.findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new AiException("Rule not found", HttpStatus.NOT_FOUND));
    if (!SUPPORTED_TRIGGERS.contains(req.triggerEvent())) {
      throw new AiException(
          "Unsupported trigger: " + req.triggerEvent(), HttpStatus.BAD_REQUEST);
    }
    r.setName(req.name());
    r.setDescription(req.description());
    r.setTriggerEvent(req.triggerEvent());
    r.setConditionsJson(req.conditionsJson() == null ? "[]" : req.conditionsJson());
    r.setActionsJson(req.actionsJson() == null ? "[]" : req.actionsJson());
    if (req.enabled() != null) r.setEnabled(req.enabled());
    return WorkflowRuleResponse.of(repo.save(r));
  }

  @Transactional
  public WorkflowRuleResponse toggle(UUID id, boolean enabled) {
    UUID tenantId = TenantContextHolder.getTenantId();
    WorkflowRule r =
        repo.findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new AiException("Rule not found", HttpStatus.NOT_FOUND));
    r.setEnabled(enabled);
    return WorkflowRuleResponse.of(repo.save(r));
  }

  @Transactional
  public void delete(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    WorkflowRule r =
        repo.findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new AiException("Rule not found", HttpStatus.NOT_FOUND));
    repo.delete(r);
  }

  public List<String> supportedTriggers() {
    return SUPPORTED_TRIGGERS;
  }
}
