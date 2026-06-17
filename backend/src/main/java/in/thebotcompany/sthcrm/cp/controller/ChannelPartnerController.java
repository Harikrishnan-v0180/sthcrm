package in.thebotcompany.sthcrm.cp.controller;

import in.thebotcompany.sthcrm.cp.dto.*;
import in.thebotcompany.sthcrm.cp.entity.CPStatus;
import in.thebotcompany.sthcrm.cp.service.ChannelPartnerService;
import in.thebotcompany.sthcrm.leads.dto.LeadResponse;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/channel-partners")
@Tag(name = "Channel Partners", description = "Channel partner and commission management")
public class ChannelPartnerController {

  private final ChannelPartnerService cpService;

  public ChannelPartnerController(ChannelPartnerService cpService) {
    this.cpService = cpService;
  }

  // ── Channel Partner CRUD ───────────────────────────────────────

  @PostMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Register a new channel partner")
  public ResponseEntity<ChannelPartnerResponse> createPartner(
      @Valid @RequestBody CreateChannelPartnerRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(cpService.createPartner(request, currentUserId));
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER',"
          + " 'TELE_CALLER', 'AUDITOR', 'CP_MANAGER')")
  @Operation(summary = "List channel partners with filters")
  public ResponseEntity<Page<ChannelPartnerResponse>> listPartners(
      @RequestParam(required = false) CPStatus status,
      @RequestParam(required = false) String search,
      @RequestParam(required = false, defaultValue = "false") boolean archived,
      @PageableDefault(size = 20) Pageable pageable) {
    return ResponseEntity.ok(cpService.listPartners(status, search, archived, pageable));
  }

  @PostMapping("/{id}/archive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER')")
  @Operation(summary = "Archive a channel partner (hide from active lists; can be restored)")
  public ResponseEntity<ChannelPartnerResponse> archivePartner(@PathVariable UUID id) {
    return ResponseEntity.ok(cpService.archivePartner(id));
  }

  @PostMapping("/{id}/unarchive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER')")
  @Operation(summary = "Restore an archived channel partner")
  public ResponseEntity<ChannelPartnerResponse> unarchivePartner(@PathVariable UUID id) {
    return ResponseEntity.ok(cpService.unarchivePartner(id));
  }

  @GetMapping("/active")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER',"
          + " 'TELE_CALLER', 'CP_MANAGER')")
  @Operation(summary = "List active channel partners")
  public ResponseEntity<List<ChannelPartnerSummaryResponse>> listActivePartners() {
    return ResponseEntity.ok(cpService.listActivePartners());
  }

  @GetMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER',"
          + " 'TELE_CALLER', 'AUDITOR', 'CP_MANAGER')")
  @Operation(summary = "Get channel partner by ID")
  public ResponseEntity<ChannelPartnerResponse> getPartner(@PathVariable UUID id) {
    return ResponseEntity.ok(cpService.getPartner(id));
  }

  @PatchMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Update channel partner details")
  public ResponseEntity<ChannelPartnerResponse> updatePartner(
      @PathVariable UUID id, @Valid @RequestBody UpdateChannelPartnerRequest request) {
    return ResponseEntity.ok(cpService.updatePartner(id, request));
  }

  @DeleteMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Delete a channel partner")
  public ResponseEntity<Void> deletePartner(@PathVariable UUID id) {
    cpService.deletePartner(id);
    return ResponseEntity.noContent().build();
  }

  // ── Commission Structures ──────────────────────────────────────

  @PostMapping("/{cpId}/structures")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Create a commission structure")
  public ResponseEntity<CommissionStructureResponse> createStructure(
      @PathVariable UUID cpId, @Valid @RequestBody CreateCommissionStructureRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(cpService.createStructure(request));
  }

  @GetMapping("/{cpId}/structures")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List commission structures for a partner")
  public ResponseEntity<List<CommissionStructureResponse>> listStructuresByPartner(
      @PathVariable UUID cpId) {
    return ResponseEntity.ok(cpService.listStructuresByPartner(cpId));
  }

  @PatchMapping("/structures/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Update a commission structure")
  public ResponseEntity<CommissionStructureResponse> updateStructure(
      @PathVariable UUID id, @Valid @RequestBody UpdateCommissionStructureRequest request) {
    return ResponseEntity.ok(cpService.updateStructure(id, request));
  }

  @DeleteMapping("/structures/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Delete a commission structure")
  public ResponseEntity<Void> deleteStructure(@PathVariable UUID id) {
    cpService.deleteStructure(id);
    return ResponseEntity.noContent().build();
  }

  // ── Commissions ────────────────────────────────────────────────

  @PostMapping("/{cpId}/commissions")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Record a commission")
  public ResponseEntity<CommissionResponse> createCommission(
      @PathVariable UUID cpId, @Valid @RequestBody CreateCommissionRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(cpService.createCommission(request));
  }

  @GetMapping("/{cpId}/commissions")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List commissions for a partner")
  public ResponseEntity<List<CommissionResponse>> listCommissionsByPartner(
      @PathVariable UUID cpId) {
    return ResponseEntity.ok(cpService.listCommissionsByPartner(cpId));
  }

  @PatchMapping("/commissions/{id}/status")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Update commission payment status")
  public ResponseEntity<CommissionResponse> updateCommissionStatus(
      @PathVariable UUID id, @Valid @RequestBody UpdateCommissionStatusRequest request) {
    return ResponseEntity.ok(cpService.updateCommissionStatus(id, request));
  }

  // ── Performance + Leaderboard ──────────────────────────────────

  @GetMapping("/{cpId}/performance")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(
      summary = "Aggregated stats for one CP: lead volume, conversion, commissions")
  public ResponseEntity<in.thebotcompany.sthcrm.cp.dto.CpPerformanceResponse> getPerformance(
      @PathVariable UUID cpId) {
    return ResponseEntity.ok(cpService.getPerformance(cpId));
  }

  @GetMapping("/leaderboard")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Top CPs by leads / bookings / commission; sort with orderBy param")
  public ResponseEntity<java.util.List<in.thebotcompany.sthcrm.cp.dto.CpLeaderboardRow>>
      leaderboard(
          @org.springframework.web.bind.annotation.RequestParam(defaultValue = "leads")
              String orderBy,
          @org.springframework.web.bind.annotation.RequestParam(defaultValue = "10")
              int limit) {
    return ResponseEntity.ok(cpService.getLeaderboard(orderBy, limit));
  }

  // ── Leads by Partner ───────────────────────────────────────────

  @GetMapping("/{cpId}/leads")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List leads referred by a partner")
  public ResponseEntity<Page<LeadResponse>> getLeadsByPartner(
      @PathVariable UUID cpId, @PageableDefault(size = 20) Pageable pageable) {
    Page<Lead> leads = cpService.getLeadsByPartner(cpId, pageable);
    return ResponseEntity.ok(leads.map(LeadResponse::fromEntity));
  }
}
