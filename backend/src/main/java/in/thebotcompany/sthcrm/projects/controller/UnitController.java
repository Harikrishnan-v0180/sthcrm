package in.thebotcompany.sthcrm.projects.controller;

import in.thebotcompany.sthcrm.projects.dto.BulkCreateUnitsRequest;
import in.thebotcompany.sthcrm.projects.dto.BulkUploadResponse;
import in.thebotcompany.sthcrm.projects.dto.ChangeUnitStatusRequest;
import in.thebotcompany.sthcrm.projects.dto.HoldUnitRequest;
import in.thebotcompany.sthcrm.projects.dto.UnitResponse;
import in.thebotcompany.sthcrm.projects.dto.UnitStatusHistoryResponse;
import in.thebotcompany.sthcrm.projects.service.CsvBulkUploadService;
import in.thebotcompany.sthcrm.projects.service.UnitService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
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
@RequestMapping("/api/v1/units")
@Tag(name = "Units", description = "Unit inventory operations")
public class UnitController {

  private final UnitService unitService;
  private final CsvBulkUploadService csvBulkUploadService;

  public UnitController(UnitService unitService, CsvBulkUploadService csvBulkUploadService) {
    this.unitService = unitService;
    this.csvBulkUploadService = csvBulkUploadService;
  }

  @PostMapping("/bulk-upload")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Bulk upload units from CSV")
  public ResponseEntity<BulkUploadResponse> bulkUpload(
      @RequestParam UUID projectId, @RequestParam("file") MultipartFile file) {
    BulkUploadResponse response = csvBulkUploadService.processUpload(projectId, file);
    return ResponseEntity.ok(response);
  }

  @PostMapping("/bulk-create")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(
      summary =
          "Seed N units onto a project for the BookMyShow-style inventory map. Idempotent —"
              + " duplicates by unit_number are skipped.")
  public ResponseEntity<UnitService.BulkCreateResult> bulkCreate(
      @RequestParam UUID projectId,
      @Valid @RequestBody BulkCreateUnitsRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(unitService.bulkCreate(projectId, request, currentUserId));
  }

  @PostMapping("/{id}/hold")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "Place a hold on a unit")
  public ResponseEntity<UnitResponse> holdUnit(
      @PathVariable UUID id,
      @Valid @RequestBody HoldUnitRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(unitService.holdUnit(id, request, currentUserId));
  }

  @PostMapping("/{id}/release")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "Release a held unit")
  public ResponseEntity<UnitResponse> releaseHold(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(unitService.releaseHold(id, currentUserId));
  }

  @GetMapping("/{id}/history")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "Audit timeline for a single unit (newest first)")
  public ResponseEntity<List<UnitStatusHistoryResponse>> getStatusHistory(@PathVariable UUID id) {
    return ResponseEntity.ok(unitService.getStatusHistory(id));
  }

  @PatchMapping("/{id}/status")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Change unit status")
  public ResponseEntity<UnitResponse> changeStatus(
      @PathVariable UUID id,
      @Valid @RequestBody ChangeUnitStatusRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(unitService.changeStatus(id, request, currentUserId));
  }
}
