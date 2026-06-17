package in.thebotcompany.sthcrm.dashboard.controller;

import in.thebotcompany.sthcrm.dashboard.dto.ExecutiveDashboardResponse;
import in.thebotcompany.sthcrm.dashboard.dto.ManagerDashboardResponse;
import in.thebotcompany.sthcrm.dashboard.dto.MorningBriefResponse;
import in.thebotcompany.sthcrm.dashboard.dto.WarRoomResponse;
import in.thebotcompany.sthcrm.dashboard.service.DashboardService;
import in.thebotcompany.sthcrm.dashboard.service.MorningBriefService;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
@Tag(name = "Dashboard", description = "Executive and manager dashboards")
public class DashboardController {

  private final DashboardService dashboardService;
  private final MorningBriefService morningBriefService;
  private final in.thebotcompany.sthcrm.pipeline.service.PipelineService pipelineService;

  public DashboardController(
      DashboardService dashboardService,
      MorningBriefService morningBriefService,
      in.thebotcompany.sthcrm.pipeline.service.PipelineService pipelineService) {
    this.dashboardService = dashboardService;
    this.morningBriefService = morningBriefService;
    this.pipelineService = pipelineService;
  }

  @GetMapping("/executive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get executive dashboard metrics")
  public ResponseEntity<ExecutiveDashboardResponse> executiveDashboard(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(dashboardService.executive(currentUserId));
  }

  @GetMapping("/manager")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Get manager dashboard metrics")
  public ResponseEntity<ManagerDashboardResponse> managerDashboard(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(dashboardService.manager());
  }

  @GetMapping("/morning-brief")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get today's morning brief")
  public ResponseEntity<MorningBriefResponse> morningBrief(
      @AuthenticationPrincipal UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return ResponseEntity.ok(morningBriefService.getOrComputeBrief(currentUserId, tenantId));
  }

  @GetMapping("/war-room")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(summary = "Get war room live display data")
  public ResponseEntity<WarRoomResponse> warRoom(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(dashboardService.warRoom());
  }

  // ── Analytics depth (Phase F) ──────────────────────────────────
  //
  // Pipeline velocity as JSON for charts. The CSV-export variant lives
  // under /api/v1/reports/pipeline-velocity; this one returns the same
  // PipelineService data without serializing through CSV first so the
  // dashboard can chart it directly.

  @GetMapping("/pipeline-velocity")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(summary = "Pipeline velocity (avg time per stage, conversion to next) as JSON")
  public ResponseEntity<in.thebotcompany.sthcrm.pipeline.dto.PipelineVelocityResponse>
      pipelineVelocity() {
    return ResponseEntity.ok(pipelineService.getPipelineVelocity());
  }
}
