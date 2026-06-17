package in.thebotcompany.sthcrm.visits.controller;

import in.thebotcompany.sthcrm.visits.dto.CompleteSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.ConflictWarning;
import in.thebotcompany.sthcrm.visits.dto.CreateSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.RescheduleSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.SiteVisitResponse;
import in.thebotcompany.sthcrm.visits.dto.UpdateSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import in.thebotcompany.sthcrm.visits.service.SiteVisitService;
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

@RestController
@RequestMapping("/api/v1/site-visits")
@Tag(name = "Site Visits", description = "Site visit scheduling and tracking")
public class SiteVisitController {

  private final SiteVisitService visitService;

  public SiteVisitController(SiteVisitService visitService) {
    this.visitService = visitService;
  }

  @PostMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Schedule a new site visit")
  public ResponseEntity<SiteVisitResponse> createVisit(
      @Valid @RequestBody CreateSiteVisitRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(visitService.createVisit(request, currentUserId));
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List site visits with filters")
  public ResponseEntity<Page<SiteVisitResponse>> listVisits(
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) UUID executiveId,
      @RequestParam(required = false) VisitStatus status,
      @RequestParam(required = false) Instant dateFrom,
      @RequestParam(required = false) Instant dateTo,
      @RequestParam(required = false, defaultValue = "false") boolean archived,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(
        visitService.listVisits(
            projectId, executiveId, status, dateFrom, dateTo, archived, pageable));
  }

  @GetMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "Get site visit by ID")
  public ResponseEntity<SiteVisitResponse> getVisit(@PathVariable UUID id) {
    return ResponseEntity.ok(visitService.getVisit(id));
  }

  @PostMapping("/{id}/archive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "Archive a site visit (hide from active lists; can be restored)")
  public ResponseEntity<SiteVisitResponse> archiveVisit(@PathVariable UUID id) {
    return ResponseEntity.ok(visitService.archiveVisit(id));
  }

  @PostMapping("/{id}/unarchive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "Restore an archived site visit")
  public ResponseEntity<SiteVisitResponse> unarchiveVisit(@PathVariable UUID id) {
    return ResponseEntity.ok(visitService.unarchiveVisit(id));
  }

  @GetMapping("/lead/{leadId}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get site visits for a lead")
  public ResponseEntity<List<SiteVisitResponse>> getVisitsByLead(@PathVariable UUID leadId) {
    return ResponseEntity.ok(visitService.getVisitsByLead(leadId));
  }

  @GetMapping("/calendar")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get site visits for calendar view")
  public ResponseEntity<List<SiteVisitResponse>> getVisitsForCalendar(
      @RequestParam Instant from, @RequestParam Instant to) {
    return ResponseEntity.ok(visitService.getVisitsForCalendar(from, to));
  }

  @PatchMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Update site visit details")
  public ResponseEntity<SiteVisitResponse> updateVisit(
      @PathVariable UUID id, @RequestBody UpdateSiteVisitRequest request) {
    return ResponseEntity.ok(visitService.updateVisit(id, request));
  }

  @PostMapping("/{id}/complete")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Complete a site visit with outcome")
  public ResponseEntity<SiteVisitResponse> completeVisit(
      @PathVariable UUID id,
      @Valid @RequestBody CompleteSiteVisitRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(visitService.completeVisit(id, request, currentUserId));
  }

  @PostMapping("/{id}/no-show")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Mark a site visit as no-show")
  public ResponseEntity<SiteVisitResponse> markNoShow(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(visitService.markNoShow(id, currentUserId));
  }

  @PostMapping("/{id}/reschedule")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Reschedule a site visit")
  public ResponseEntity<SiteVisitResponse> rescheduleVisit(
      @PathVariable UUID id,
      @Valid @RequestBody RescheduleSiteVisitRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(visitService.rescheduleVisit(id, request, currentUserId));
  }

  @GetMapping("/conflicts")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Check scheduling conflicts for an executive")
  public ResponseEntity<List<ConflictWarning>> checkConflicts(
      @RequestParam UUID executiveId,
      @RequestParam Instant scheduledAt,
      @RequestParam(defaultValue = "60") int durationMinutes) {
    return ResponseEntity.ok(
        visitService.checkConflicts(executiveId, scheduledAt, durationMinutes));
  }
}
