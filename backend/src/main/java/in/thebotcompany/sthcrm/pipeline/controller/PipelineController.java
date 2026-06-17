package in.thebotcompany.sthcrm.pipeline.controller;

import in.thebotcompany.sthcrm.pipeline.dto.CreateLossReasonRequest;
import in.thebotcompany.sthcrm.pipeline.dto.CreateStageRequest;
import in.thebotcompany.sthcrm.pipeline.dto.KanbanResponse;
import in.thebotcompany.sthcrm.pipeline.dto.LossReasonResponse;
import in.thebotcompany.sthcrm.pipeline.dto.PipelineVelocityResponse;
import in.thebotcompany.sthcrm.pipeline.dto.StageResponse;
import in.thebotcompany.sthcrm.pipeline.dto.UpdateStageRequest;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/pipeline")
@Tag(name = "Pipeline", description = "Sales pipeline stages, kanban, and velocity")
public class PipelineController {

  private final PipelineService pipelineService;

  public PipelineController(PipelineService pipelineService) {
    this.pipelineService = pipelineService;
  }

  @GetMapping("/stages")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List pipeline stages")
  public ResponseEntity<List<StageResponse>> listStages() {
    return ResponseEntity.ok(pipelineService.listStages());
  }

  @PostMapping("/stages")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a pipeline stage")
  public ResponseEntity<StageResponse> createStage(@Valid @RequestBody CreateStageRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(pipelineService.createStage(request));
  }

  @PatchMapping("/stages/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Update a pipeline stage")
  public ResponseEntity<StageResponse> updateStage(
      @PathVariable UUID id, @RequestBody UpdateStageRequest request) {
    return ResponseEntity.ok(pipelineService.updateStage(id, request));
  }

  @GetMapping("/loss-reasons")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List loss reasons")
  public ResponseEntity<List<LossReasonResponse>> listLossReasons() {
    return ResponseEntity.ok(pipelineService.listLossReasons());
  }

  @PostMapping("/loss-reasons")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a loss reason")
  public ResponseEntity<LossReasonResponse> createLossReason(
      @Valid @RequestBody CreateLossReasonRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(pipelineService.createLossReason(request));
  }

  @GetMapping("/kanban")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get kanban board view")
  public ResponseEntity<KanbanResponse> getKanban(@RequestParam(required = false) UUID projectId) {
    return ResponseEntity.ok(pipelineService.getKanban(projectId));
  }

  @GetMapping("/velocity")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Get pipeline velocity metrics")
  public ResponseEntity<PipelineVelocityResponse> getPipelineVelocity() {
    return ResponseEntity.ok(pipelineService.getPipelineVelocity());
  }
}
