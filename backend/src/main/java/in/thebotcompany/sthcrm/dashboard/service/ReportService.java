package in.thebotcompany.sthcrm.dashboard.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.pipeline.repo.LeadStageHistoryRepository;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  private static final DateTimeFormatter DATE_FMT =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(IST);
  private static final int BATCH_SIZE = 500;

  private final LeadRepository leadRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final LeadStageHistoryRepository stageHistoryRepository;
  private final PipelineService pipelineService;
  private final UserRepository userRepository;

  public ReportService(
      LeadRepository leadRepository,
      SiteVisitRepository siteVisitRepository,
      LeadStageHistoryRepository stageHistoryRepository,
      PipelineService pipelineService,
      UserRepository userRepository) {
    this.leadRepository = leadRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.stageHistoryRepository = stageHistoryRepository;
    this.pipelineService = pipelineService;
    this.userRepository = userRepository;
  }

  @Transactional(readOnly = true)
  public void generateLeadsReport(
      LeadStage stage,
      String source,
      UUID assignedTo,
      UUID projectId,
      LeadTemperature temperature,
      Instant createdFrom,
      Instant createdTo,
      HttpServletResponse response)
      throws IOException {
    UUID tenantId = TenantContextHolder.getTenantId();
    Map<UUID, String> userNames = buildUserNameMap(tenantId);

    setCsvHeaders(response, "leads-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Display ID,Full Name,Phone,Email,Source,Stage,Temperature,Assigned To,Created At");
      w.newLine();

      int page = 0;
      Page<Lead> batch;
      do {
        batch =
            leadRepository.findByTenantFiltered(
                tenantId,
                stage != null ? stage.name() : null,
                source,
                assignedTo,
                projectId,
                temperature != null ? temperature.name() : null,
                createdFrom,
                createdTo,
                false,
                null, // no free-text search from reports
                PageRequest.of(page, BATCH_SIZE));
        for (Lead l : batch.getContent()) {
          w.write(esc(l.getDisplayId()));
          w.write(",");
          w.write(esc(l.getFullName()));
          w.write(",");
          w.write(esc(l.getPhone()));
          w.write(",");
          w.write(esc(l.getEmail()));
          w.write(",");
          w.write(esc(l.getSource()));
          w.write(",");
          w.write(esc(l.getCurrentStage() != null ? l.getCurrentStage().name() : ""));
          w.write(",");
          w.write(esc(l.getTemperature() != null ? l.getTemperature().name() : ""));
          w.write(",");
          w.write(
              esc(
                  l.getAssignedToUserId() != null
                      ? userNames.getOrDefault(
                          l.getAssignedToUserId(), l.getAssignedToUserId().toString())
                      : ""));
          w.write(",");
          w.write(esc(l.getCreatedAt() != null ? DATE_FMT.format(l.getCreatedAt()) : ""));
          w.newLine();
        }
        page++;
      } while (batch.hasNext());
    }
  }

  @Transactional(readOnly = true)
  public void generatePipelineVelocityReport(HttpServletResponse response) throws IOException {
    var velocity = pipelineService.getPipelineVelocity();

    setCsvHeaders(response, "pipeline-velocity-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Stage,Display Name,Avg Time (hours),Lead Count,Conversion %");
      w.newLine();

      for (var sv : velocity.stages()) {
        w.write(esc(sv.stage()));
        w.write(",");
        w.write(esc(sv.displayName()));
        w.write(",");
        w.write(sv.avgTimeSeconds() != null ? String.valueOf(sv.avgTimeSeconds() / 3600) : "N/A");
        w.write(",");
        w.write(String.valueOf(sv.leadCount()));
        w.write(",");
        w.write(sv.conversionToNextPct().toPlainString());
        w.newLine();
      }
    }
  }

  @Transactional(readOnly = true)
  public void generateSourcePerformanceReport(
      Instant from, Instant to, HttpServletResponse response) throws IOException {
    UUID tenantId = TenantContextHolder.getTenantId();
    if (from == null) {
      from = LocalDate.now(IST).minusDays(30).atStartOfDay(IST).toInstant();
    }
    if (to == null) {
      to = Instant.now();
    }

    var rows = leadRepository.countBySourceInRange(tenantId, from, to);
    long total = rows.stream().mapToLong(r -> (Long) r[1]).sum();

    setCsvHeaders(response, "source-performance-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Source,Lead Count,Percentage");
      w.newLine();

      for (Object[] row : rows) {
        String source = (String) row[0];
        long count = (Long) row[1];
        BigDecimal pct =
            total > 0
                ? BigDecimal.valueOf(count)
                    .multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        w.write(esc(source != null ? source : "Unknown"));
        w.write(",");
        w.write(String.valueOf(count));
        w.write(",");
        w.write(pct.toPlainString());
        w.newLine();
      }
    }
  }

  @Transactional(readOnly = true)
  public void generateExecutivePerformanceReport(
      Instant from, Instant to, HttpServletResponse response) throws IOException {
    UUID tenantId = TenantContextHolder.getTenantId();
    if (from == null) {
      from = LocalDate.now(IST).minusDays(30).atStartOfDay(IST).toInstant();
    }
    Map<UUID, String> userNames = buildUserNameMap(tenantId);

    var rows = leadRepository.conversionRateByExecutive(tenantId, from);

    setCsvHeaders(response, "executive-performance-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Executive,Total Leads,Booked,Conversion Rate %");
      w.newLine();

      for (Object[] row : rows) {
        UUID uid = (UUID) row[0];
        long total = ((Number) row[1]).longValue();
        long booked = ((Number) row[2]).longValue();
        BigDecimal rate =
            total > 0
                ? BigDecimal.valueOf(booked)
                    .multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        w.write(esc(userNames.getOrDefault(uid, uid.toString())));
        w.write(",");
        w.write(String.valueOf(total));
        w.write(",");
        w.write(String.valueOf(booked));
        w.write(",");
        w.write(rate.toPlainString());
        w.newLine();
      }
    }
  }

  @Transactional(readOnly = true)
  public void generateSiteVisitReport(Instant from, Instant to, HttpServletResponse response)
      throws IOException {
    UUID tenantId = TenantContextHolder.getTenantId();
    if (from == null) {
      from = LocalDate.now(IST).minusDays(30).atStartOfDay(IST).toInstant();
    }
    if (to == null) {
      to = Instant.now();
    }
    Map<UUID, String> userNames = buildUserNameMap(tenantId);

    setCsvHeaders(response, "site-visit-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Lead ID,Project ID,Executive,Scheduled At,Status,Outcome,Completed At");
      w.newLine();

      int page = 0;
      Page<SiteVisit> batch;
      do {
        batch =
            siteVisitRepository.findByTenantFiltered(
                tenantId, null, null, null, from, to, false, PageRequest.of(page, BATCH_SIZE));
        for (SiteVisit v : batch.getContent()) {
          w.write(esc(v.getLeadId().toString()));
          w.write(",");
          w.write(esc(v.getProjectId().toString()));
          w.write(",");
          w.write(
              esc(
                  userNames.getOrDefault(
                      v.getAssignedExecutiveUserId(), v.getAssignedExecutiveUserId().toString())));
          w.write(",");
          w.write(esc(v.getScheduledAt() != null ? DATE_FMT.format(v.getScheduledAt()) : ""));
          w.write(",");
          w.write(esc(v.getStatus() != null ? v.getStatus().name() : ""));
          w.write(",");
          w.write(esc(v.getOutcome() != null ? v.getOutcome().name() : ""));
          w.write(",");
          w.write(esc(v.getCompletedAt() != null ? DATE_FMT.format(v.getCompletedAt()) : ""));
          w.newLine();
        }
        page++;
      } while (batch.hasNext());
    }
  }

  @Transactional(readOnly = true)
  public void generateLossAnalysisReport(Instant from, HttpServletResponse response)
      throws IOException {
    UUID tenantId = TenantContextHolder.getTenantId();
    if (from == null) {
      from = LocalDate.now(IST).minusDays(30).atStartOfDay(IST).toInstant();
    }

    var rows = stageHistoryRepository.countLossReasons(tenantId, from);

    setCsvHeaders(response, "loss-analysis-report.csv");
    try (BufferedWriter w = createWriter(response)) {
      w.write("Reason,Count");
      w.newLine();

      for (Object[] row : rows) {
        String reason = (String) row[0];
        long count = (Long) row[1];
        w.write(esc(reason != null ? reason : "No reason provided"));
        w.write(",");
        w.write(String.valueOf(count));
        w.newLine();
      }
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private Map<UUID, String> buildUserNameMap(UUID tenantId) {
    return userRepository.findAllByTenantId(tenantId).stream()
        .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));
  }

  private void setCsvHeaders(HttpServletResponse response, String filename) {
    response.setContentType("text/csv");
    response.setHeader("Content-Disposition", "attachment; filename=" + filename);
    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
  }

  private BufferedWriter createWriter(HttpServletResponse response) throws IOException {
    return new BufferedWriter(
        new OutputStreamWriter(response.getOutputStream(), StandardCharsets.UTF_8));
  }

  private static String esc(String value) {
    if (value == null) return "";
    if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
      return "\"" + value.replace("\"", "\"\"") + "\"";
    }
    return value;
  }
}
