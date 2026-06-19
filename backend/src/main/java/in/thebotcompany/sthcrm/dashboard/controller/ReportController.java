package in.thebotcompany.sthcrm.dashboard.controller;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.dashboard.service.ReportService;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
@Tag(name = "Reports", description = "CSV report generation")
public class ReportController {

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  private final ReportService reportService;
  private final LeadRepository leadRepository;
  private final SiteVisitRepository siteVisitRepository;

  public ReportController(
      ReportService reportService,
      LeadRepository leadRepository,
      SiteVisitRepository siteVisitRepository) {
    this.reportService = reportService;
    this.leadRepository = leadRepository;
    this.siteVisitRepository = siteVisitRepository;
  }

  @GetMapping("/leads")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR')")
  @Operation(summary = "Export leads report as CSV")
  public void leadsReport(
      @RequestParam(required = false) LeadStage stage,
      @RequestParam(required = false) String source,
      @RequestParam(required = false) UUID assignedTo,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) LeadTemperature temperature,
      @RequestParam(required = false) Instant createdFrom,
      @RequestParam(required = false) Instant createdTo,
      HttpServletResponse response)
      throws IOException {
    reportService.generateLeadsReport(
        stage, source, assignedTo, projectId, temperature, createdFrom, createdTo, response);
  }

  @GetMapping("/pipeline-velocity")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR')")
  @Operation(summary = "Export pipeline velocity report as CSV")
  public void pipelineVelocityReport(HttpServletResponse response) throws IOException {
    reportService.generatePipelineVelocityReport(response);
  }

  @GetMapping("/source-performance")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR')")
  @Operation(summary = "Export source performance report as CSV")
  public void sourcePerformanceReport(
      @RequestParam(required = false) Instant from,
      @RequestParam(required = false) Instant to,
      HttpServletResponse response)
      throws IOException {
    reportService.generateSourcePerformanceReport(from, to, response);
  }

  @GetMapping("/executive-performance")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Export executive performance report as CSV")
  public void executivePerformanceReport(
      @RequestParam(required = false) Instant from,
      @RequestParam(required = false) Instant to,
      HttpServletResponse response)
      throws IOException {
    reportService.generateExecutivePerformanceReport(from, to, response);
  }

  @GetMapping("/site-visits")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR')")
  @Operation(summary = "Export site visit report as CSV")
  public void siteVisitReport(
      @RequestParam(required = false) Instant from,
      @RequestParam(required = false) Instant to,
      HttpServletResponse response)
      throws IOException {
    reportService.generateSiteVisitReport(from, to, response);
  }

  @GetMapping("/loss-analysis")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR')")
  @Operation(summary = "Export loss analysis report as CSV")
  public void lossAnalysisReport(
      @RequestParam(required = false) Instant from, HttpServletResponse response)
      throws IOException {
    reportService.generateLossAnalysisReport(from, response);
  }

  @GetMapping("/source-breakdown")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Lead source breakdown for Speed AI donut chart")
  public ResponseEntity<Map<String, Object>> sourceBreakdown() {
    UUID tenantId = TenantContextHolder.getTenantId();
    Instant from = Instant.now().minus(90, ChronoUnit.DAYS);
    Instant to = Instant.now();
    List<Object[]> rows = leadRepository.countBySourceInRange(tenantId, from, to);
    long total = rows.stream().mapToLong(r -> ((Number) r[1]).longValue()).sum();
    List<Map<String, Object>> data = new ArrayList<>();
    for (Object[] row : rows) {
      String src = row[0] != null ? row[0].toString() : "Unknown";
      long count = ((Number) row[1]).longValue();
      Map<String, Object> item = new LinkedHashMap<>();
      item.put("source", src);
      item.put("count", count);
      item.put("percentage", total > 0 ? Math.round(count * 1000.0 / total) / 10.0 : 0);
      data.add(item);
    }
    return ResponseEntity.ok(Map.of("data", data));
  }

  @GetMapping("/conversion-trend")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Weekly lead/visit/booking trend for Speed AI line chart")
  public ResponseEntity<Map<String, Object>> conversionTrend(
      @RequestParam(defaultValue = "weekly") String period) {
    UUID tenantId = TenantContextHolder.getTenantId();
    int days = "monthly".equals(period) ? 30 : 7;
    LocalDate today = LocalDate.now(IST);
    List<Map<String, Object>> data = new ArrayList<>();
    for (int i = days - 1; i >= 0; i--) {
      LocalDate day = today.minusDays(i);
      Instant start = day.atStartOfDay(IST).toInstant();
      Instant end = day.plusDays(1).atStartOfDay(IST).toInstant();
      long leads = leadRepository.countCreatedInRange(tenantId, start, end);
      long visits = siteVisitRepository.countByTenantInRange(tenantId, start, end);
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("date", day.toString());
      row.put("leads", leads);
      row.put("visits", visits);
      row.put("bookings", 0);
      data.add(row);
    }
    return ResponseEntity.ok(Map.of("period", period, "data", data));
  }
}
