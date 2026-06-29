package in.thebotcompany.p2crm.dashboard.controller;

import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.*;
import in.thebotcompany.p2crm.dashboard.service.DashboardLiveBroadcastService;
import in.thebotcompany.p2crm.dashboard.service.IntelligenceDashboardService;
import in.thebotcompany.p2crm.dashboard.service.LeadResponseHeatmapService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/dashboard/intelligence")
@Tag(name = "Intelligence Dashboard", description = "Real-time intelligence dashboard metrics")
public class IntelligenceDashboardController {

    private static final String ALL_ROLES =
        "hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD'," +
        "'SALES_EXECUTIVE','TELE_CALLER','AUDITOR')";

    private final IntelligenceDashboardService service;
    private final DashboardLiveBroadcastService broadcast;
    private final LeadResponseHeatmapService heatmapService;

    public IntelligenceDashboardController(IntelligenceDashboardService service,
            DashboardLiveBroadcastService broadcast,
            LeadResponseHeatmapService heatmapService) {
        this.service = service;
        this.broadcast = broadcast;
        this.heatmapService = heatmapService;
    }

    @GetMapping("/snapshot")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Full dashboard snapshot (initial composite load)")
    public ResponseEntity<DashboardSnapshotResponse> snapshot(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.snapshot());
    }

    @GetMapping("/tickers")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Live intelligence ticker row (6 metric cards)")
    public ResponseEntity<TickersResponse> tickers(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.tickers());
    }

    @GetMapping("/kpis")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "8 KPI cards with trend direction")
    public ResponseEntity<KpisResponse> kpis(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.kpis());
    }

    @GetMapping("/revenue-series")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Revenue / pipeline chart series (trend, OHLC, forecast)")
    public ResponseEntity<RevenuePipelineSeriesResponse> revenueSeries(
            @AuthenticationPrincipal UUID currentUserId,
            @RequestParam(required = false, defaultValue = "Bookings") String metric,
            @RequestParam(required = false, defaultValue = "1M") String period) {
        return ResponseEntity.ok(service.revenueSeries(metric, period));
    }

    @GetMapping("/funnel")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Pipeline funnel by stage")
    public ResponseEntity<FunnelResponse> funnel(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.funnel());
    }

    @GetMapping("/booking-conversion")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Booking conversion donut")
    public ResponseEntity<BookingConversionResponse> bookingConversion(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.bookingConversion());
    }

    @GetMapping("/collections-progress")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Collections progress gauge")
    public ResponseEntity<CollectionsProgressResponse> collectionsProgress(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.collectionsProgress());
    }

    @GetMapping("/site-visit-trend")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Site visit trend (scheduled vs completed)")
    public ResponseEntity<SiteVisitTrendResponse> siteVisitTrend(
            @AuthenticationPrincipal UUID currentUserId,
            @RequestParam(required = false, defaultValue = "1M") String period) {
        return ResponseEntity.ok(service.siteVisitTrend(period));
    }

    @GetMapping("/team-performance")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD')")
    @Operation(summary = "Sales executive ranking")
    public ResponseEntity<TeamPerformanceResponse> teamPerformance(
            @AuthenticationPrincipal UUID currentUserId,
            @RequestParam(required = false, defaultValue = "Bookings") String rankBy,
            @RequestParam(required = false, defaultValue = "This Month") String period) {
        return ResponseEntity.ok(service.teamPerformance(rankBy, period));
    }

    @GetMapping("/projects-at-glance")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Projects inventory and pipeline snapshot")
    public ResponseEntity<ProjectsAtGlanceResponse> projectsAtGlance(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.projectsAtGlance());
    }

    @GetMapping("/revenue-leakage")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD')")
    @Operation(summary = "Revenue leakage detection")
    public ResponseEntity<RevenueLeakageResponse> revenueLeakage(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.revenueLeakage());
    }

    @GetMapping("/collection-aging")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER')")
    @Operation(summary = "Collection aging buckets")
    public ResponseEntity<CollectionAgingResponse> collectionAging(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.collectionAging());
    }

    @GetMapping("/roleplay-performance")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD')")
    @Operation(summary = "Roleplay training performance summary")
    public ResponseEntity<RoleplayPerformanceResponse> roleplayPerformance(
            @AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.roleplayPerformance());
    }

    @GetMapping("/project-performance")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Project performance comparison")
    public ResponseEntity<ProjectPerformanceResponse> projectPerformance(@AuthenticationPrincipal UUID currentUserId) {
        return ResponseEntity.ok(service.projectPerformance());
    }

    @GetMapping("/lead-response-heatmap")
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "Lead response heatmap (FRT, contact rate, SLA miss, etc.)")
    public ResponseEntity<LeadResponseHeatmapResponse> leadResponseHeatmap(
            @AuthenticationPrincipal UUID currentUserId,
            @RequestParam(required = false, defaultValue = "FRT")       String metric,
            @RequestParam(required = false, defaultValue = "DAY_HOUR")  String viewMode,
            @RequestParam(required = false) String dateFrom,
            @RequestParam(required = false) String dateTo,
            @RequestParam(required = false) UUID projectId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) String leadSource,
            @RequestParam(required = false) UUID campaignId) {
        return ResponseEntity.ok(heatmapService.heatmap(
                metric, viewMode, dateFrom, dateTo,
                projectId, teamId, employeeId, leadSource, campaignId));
    }

    @GetMapping(value = "/live", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @PreAuthorize(ALL_ROLES)
    @Operation(summary = "SSE stream for live dashboard updates")
    public SseEmitter live(@AuthenticationPrincipal UUID currentUserId) {
        UUID tenantId = TenantContextHolder.getTenantId();
        return broadcast.subscribe(tenantId);
    }
}
