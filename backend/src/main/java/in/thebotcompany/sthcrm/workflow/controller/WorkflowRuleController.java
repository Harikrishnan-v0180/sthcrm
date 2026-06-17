package in.thebotcompany.sthcrm.workflow.controller;

import in.thebotcompany.sthcrm.workflow.dto.WorkflowRuleRequest;
import in.thebotcompany.sthcrm.workflow.dto.WorkflowRuleResponse;
import in.thebotcompany.sthcrm.workflow.service.WorkflowRuleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/workflow/rules")
@Tag(name = "Workflow Automation", description = "If/then rules over CRM domain events")
public class WorkflowRuleController {

  private final WorkflowRuleService service;

  public WorkflowRuleController(WorkflowRuleService service) {
    this.service = service;
  }

  @PostMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a new workflow rule")
  public ResponseEntity<WorkflowRuleResponse> create(
      @Valid @RequestBody WorkflowRuleRequest req,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(service.create(req, currentUserId));
  }

  @GetMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "List all rules for the current tenant")
  public ResponseEntity<List<WorkflowRuleResponse>> list() {
    return ResponseEntity.ok(service.list());
  }

  @PutMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  public ResponseEntity<WorkflowRuleResponse> update(
      @PathVariable UUID id, @Valid @RequestBody WorkflowRuleRequest req) {
    return ResponseEntity.ok(service.update(id, req));
  }

  @PostMapping("/{id}/toggle")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Enable or disable a rule without editing it")
  public ResponseEntity<WorkflowRuleResponse> toggle(
      @PathVariable UUID id, @RequestBody Map<String, Boolean> body) {
    return ResponseEntity.ok(service.toggle(id, body.getOrDefault("enabled", true)));
  }

  @DeleteMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  public ResponseEntity<Void> delete(@PathVariable UUID id) {
    service.delete(id);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/triggers")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Discover supported trigger event names for the UI builder")
  public ResponseEntity<List<String>> triggers() {
    return ResponseEntity.ok(service.supportedTriggers());
  }
}
