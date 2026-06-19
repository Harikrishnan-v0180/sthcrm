package in.thebotcompany.sthcrm.leads.controller;

import in.thebotcompany.sthcrm.leads.dto.AssignLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadResponse;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateRequest;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateResponse;
import in.thebotcompany.sthcrm.leads.dto.CreateLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadBulkImportResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadDetailResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadNoteRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadNoteResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadScoreResponse;
import in.thebotcompany.sthcrm.leads.dto.TimelineEntryResponse;
import in.thebotcompany.sthcrm.leads.dto.UpdateLeadRequest;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.service.LeadBulkImportService;
import in.thebotcompany.sthcrm.leads.service.LeadService;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveRequest;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveResponse;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/leads")
@Tag(name = "Leads", description = "Lead management and lifecycle")
public class LeadController {

  private final LeadService leadService;
  private final LeadBulkImportService bulkImportService;
  private final PipelineService pipelineService;

  public LeadController(
      LeadService leadService,
      LeadBulkImportService bulkImportService,
      PipelineService pipelineService) {
    this.leadService = leadService;
    this.bulkImportService = bulkImportService;
    this.pipelineService = pipelineService;
  }

  @PostMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Create a new lead")
  public ResponseEntity<LeadResponse> createLead(
      @Valid @RequestBody CreateLeadRequest request, @AuthenticationPrincipal UUID currentUserId) {
    LeadResponse response = leadService.createLead(request, currentUserId);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List leads with filters")
  public ResponseEntity<Page<LeadResponse>> listLeads(
      @RequestParam(required = false) LeadStage stage,
      @RequestParam(required = false) String source,
      @RequestParam(required = false) UUID assignedTo,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) LeadTemperature temperature,
      @RequestParam(required = false) Instant createdFrom,
      @RequestParam(required = false) Instant createdTo,
      @RequestParam(required = false, defaultValue = "false") boolean archived,
      @RequestParam(required = false) String q,
      @AuthenticationPrincipal UUID currentUserId,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(
        leadService.listLeads(
            stage,
            source,
            assignedTo,
            projectId,
            temperature,
            createdFrom,
            createdTo,
            archived,
            q,
            currentUserId,
            pageable));
  }

  @GetMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "Get lead detail by ID")
  public ResponseEntity<LeadDetailResponse> getLead(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.getLead(id, currentUserId));
  }

  @PatchMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Update lead fields")
  public ResponseEntity<LeadResponse> updateLead(
      @PathVariable UUID id,
      @Valid @RequestBody UpdateLeadRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.updateLead(id, request, currentUserId));
  }

  @PostMapping("/{id}/archive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Archive a lead (hide from active pipeline, can be restored)")
  public ResponseEntity<LeadResponse> archiveLead(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.archiveLead(id, currentUserId));
  }

  @PostMapping("/{id}/unarchive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Restore an archived lead")
  public ResponseEntity<LeadResponse> unarchiveLead(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.unarchiveLead(id, currentUserId));
  }

  @PostMapping("/{id}/stage")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Move lead to a different pipeline stage")
  public ResponseEntity<StageMoveResponse> moveStage(
      @PathVariable UUID id,
      @Valid @RequestBody StageMoveRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(pipelineService.moveStage(id, request, currentUserId));
  }

  @PostMapping("/{id}/notes")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Add a note to a lead")
  public ResponseEntity<LeadNoteResponse> addNote(
      @PathVariable UUID id,
      @Valid @RequestBody LeadNoteRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    LeadNoteResponse response = leadService.addNote(id, request, currentUserId);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @PostMapping("/{id}/assign")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(summary = "Assign a lead to a user")
  public ResponseEntity<AssignLeadResponse> assignLead(
      @PathVariable UUID id,
      @Valid @RequestBody AssignLeadRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.assignLead(id, request, currentUserId));
  }

  @GetMapping("/{id}/timeline")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "Get lead timeline history")
  public ResponseEntity<List<TimelineEntryResponse>> getTimeline(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.getTimeline(id, currentUserId));
  }

  @PostMapping("/check-duplicate")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Check for duplicate leads")
  public ResponseEntity<CheckDuplicateResponse> checkDuplicate(
      @Valid @RequestBody CheckDuplicateRequest request) {
    return ResponseEntity.ok(leadService.checkDuplicate(request));
  }

  @PostMapping("/bulk-import")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Bulk import leads from CSV")
  public ResponseEntity<LeadBulkImportResponse> bulkImport(
      @RequestParam("file") MultipartFile file, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(bulkImportService.processImport(file, currentUserId));
  }

  @GetMapping("/{id}/score-history")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "Get lead score history")
  public ResponseEntity<List<LeadScoreResponse>> getScoreHistory(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leadService.getScoreHistory(id, currentUserId));
  }

  @org.springframework.web.bind.annotation.DeleteMapping("/{id}/erase")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(
      summary = "Right to erasure — zero out PII (DPDPA 2023 §17)",
      description =
          "Irreversible. Replaces full_name, phone, email, alt_phone with placeholder"
              + " values and sets erased_at. The lead row is retained for pipeline"
              + " history and stage analytics. Cannot be undone.")
  public ResponseEntity<Void> eraseLead(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    leadService.eraseLead(id, currentUserId);
    return ResponseEntity.noContent().build();
  }
}
