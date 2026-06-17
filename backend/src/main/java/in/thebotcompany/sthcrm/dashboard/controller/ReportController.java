package in.thebotcompany.sthcrm.dashboard.controller;

import in.thebotcompany.sthcrm.dashboard.service.ReportService;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
@Tag(name = "Reports", description = "CSV report generation")
public class ReportController {

  private final ReportService reportService;

  public ReportController(ReportService reportService) {
    this.reportService = reportService;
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
}
