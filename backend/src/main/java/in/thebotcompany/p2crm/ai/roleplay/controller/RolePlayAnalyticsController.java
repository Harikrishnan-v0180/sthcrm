package in.thebotcompany.p2crm.ai.roleplay.controller;

import in.thebotcompany.p2crm.ai.roleplay.dto.BandDistributionPointDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.CategoryAverageDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.CategoryScoreResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.CoachDebriefAnalyticsResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.CoachDebriefAnalyticsResponse.EmployeeDebriefDetail;
import in.thebotcompany.p2crm.ai.roleplay.dto.ScoreTrendPointDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.TeamMemberAnalyticsDto;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefStatus;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachDebriefSessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.CoachRetryAttemptRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.auth.entity.User;
import in.thebotcompany.p2crm.auth.repo.UserRepository;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay/analytics")
@Tag(name = "Role-Play Analytics", description = "Manager analytics for role-play sessions")
public class RolePlayAnalyticsController {

  private final RolePlaySessionRepository       sessionRepository;
  private final RolePlayEvaluationRepository    evaluationRepository;
  private final RolePlayCategoryScoreRepository categoryScoreRepository;
  private final UserRepository                  userRepository;
  private final CoachDebriefSessionRepository   debriefSessionRepository;
  private final CoachRetryAttemptRepository     retryAttemptRepository;

  public RolePlayAnalyticsController(
      RolePlaySessionRepository sessionRepository,
      RolePlayEvaluationRepository evaluationRepository,
      RolePlayCategoryScoreRepository categoryScoreRepository,
      UserRepository userRepository,
      CoachDebriefSessionRepository debriefSessionRepository,
      CoachRetryAttemptRepository retryAttemptRepository) {
    this.sessionRepository       = sessionRepository;
    this.evaluationRepository    = evaluationRepository;
    this.categoryScoreRepository = categoryScoreRepository;
    this.userRepository          = userRepository;
    this.debriefSessionRepository = debriefSessionRepository;
    this.retryAttemptRepository  = retryAttemptRepository;
  }

  // ── Existing endpoints ──────────────────────────────────────────────────────

  @GetMapping("/overview")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Get overview analytics: total sessions, average score")
  public ResponseEntity<Map<String, Object>> getOverview(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();

    long totalCompleted = sessionRepository.countByTenantIdAndStatusAndDeletedAtIsNull(
        tenantId, RolePlayStatus.COMPLETED);

    Double avgScore = sessionRepository.findAverageScore(tenantId, employeeId, projectId, effectiveFrom, effectiveTo);

    Map<String, Object> overview = new LinkedHashMap<>();
    overview.put("totalCompleted", totalCompleted);
    overview.put("averageScore", avgScore != null ? Math.round(avgScore) : 0);
    return ResponseEntity.ok(overview);
  }

  @GetMapping("/sessions")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "List all sessions with filters (manager view)")
  public ResponseEntity<Page<SessionResponse>> listSessions(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
      @AuthenticationPrincipal UUID currentUserId,
      Pageable pageable) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();
    return ResponseEntity.ok(
        sessionRepository.findFiltered(tenantId, employeeId, projectId, effectiveFrom, effectiveTo, pageable)
            .map(session -> SessionResponse.fromEntity(session, "", "",
                List.<in.thebotcompany.p2crm.ai.roleplay.dto.TurnResponse>of())));
  }

  @GetMapping("/category-scores")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Get category scores for a session (manager view)")
  public ResponseEntity<List<CategoryScoreResponse>> getCategoryScores(
      @RequestParam UUID sessionId) {
    return ResponseEntity.ok(
        categoryScoreRepository.findBySessionId(sessionId)
            .stream().map(cs -> CategoryScoreResponse.fromEntity(cs, List.of())).toList());
  }

  // ── New analytics endpoints ─────────────────────────────────────────────────

  @GetMapping("/team")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Team leaderboard: per-employee session count and average score")
  public ResponseEntity<List<TeamMemberAnalyticsDto>> getTeamAnalytics(
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();
    List<Object[]> rows = sessionRepository.findTeamSummary(tenantId, projectId, null, null, effectiveFrom, effectiveTo);

    List<UUID> employeeIds = rows.stream()
        .map(r -> toUuid(r[0]))
        .collect(Collectors.toList());

    Map<UUID, String> nameMap = userRepository.findAllById(employeeIds).stream()
        .collect(Collectors.toMap(User::getId, User::getFullName));

    List<TeamMemberAnalyticsDto> team = rows.stream().map(r -> {
      UUID   empId  = toUuid(r[0]);
      long   count  = ((Number) r[1]).longValue();
      double avg    = r[2] != null ? Math.round(((Number) r[2]).doubleValue()) : 0.0;
      int    best   = r[3] != null ? ((Number) r[3]).intValue() : 0;
      String lastAt = toInstantString(r[4]);
      return new TeamMemberAnalyticsDto(
          empId.toString(),
          nameMap.getOrDefault(empId, "Employee"),
          count, avg, best, lastAt);
    }).collect(Collectors.toList());

    return ResponseEntity.ok(team);
  }

  @GetMapping("/band-distribution")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Distribution of sessions across performance bands")
  public ResponseEntity<List<BandDistributionPointDto>> getBandDistribution(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();
    List<Object[]> rows = evaluationRepository.findBandDistribution(
        tenantId, employeeId, projectId, null, null, effectiveFrom, effectiveTo);

    List<BandDistributionPointDto> result = rows.stream()
        .map(r -> new BandDistributionPointDto(r[0].toString(), ((Number) r[1]).longValue()))
        .collect(Collectors.toList());

    return ResponseEntity.ok(result);
  }

  @GetMapping("/score-trend")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Weekly average score trend")
  public ResponseEntity<List<ScoreTrendPointDto>> getScoreTrend(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();
    List<Object[]> raw = evaluationRepository.findScoreTrendData(
        tenantId, employeeId, projectId, null, null, effectiveFrom, effectiveTo);

    // Group by Monday of each ISO week (in UTC)
    Map<String, List<Integer>> byWeek = new TreeMap<>();
    for (Object[] row : raw) {
      Instant   ts    = toInstant(row[0]);
      int       score = ((Number) row[1]).intValue();
      LocalDate date  = LocalDate.ofInstant(ts, ZoneOffset.UTC);
      LocalDate mon   = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
      byWeek.computeIfAbsent(mon.toString(), k -> new ArrayList<>()).add(score);
    }

    List<ScoreTrendPointDto> trend = byWeek.entrySet().stream()
        .map(e -> {
          double avg = e.getValue().stream().mapToInt(Integer::intValue).average().orElse(0);
          return new ScoreTrendPointDto(
              e.getKey(),
              Math.round(avg * 10.0) / 10.0,
              e.getValue().size());
        })
        .collect(Collectors.toList());

    return ResponseEntity.ok(trend);
  }

  @GetMapping("/category-averages")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Team average score per evaluation category")
  public ResponseEntity<List<CategoryAverageDto>> getCategoryAverages(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();
    List<Object[]> rows = categoryScoreRepository.findCategoryAverages(
        tenantId, employeeId, projectId, null, null, effectiveFrom, effectiveTo);

    List<CategoryAverageDto> result = rows.stream().map(r -> {
      String cat = r[0].toString();
      double avg = r[1] != null ? ((Number) r[1]).doubleValue() : 0.0;
      double max = r[2] != null ? ((Number) r[2]).doubleValue() : 1.0;
      double pct = max > 0 ? Math.round((avg / max) * 1000.0) / 10.0 : 0.0;
      return new CategoryAverageDto(cat, Math.round(avg * 10.0) / 10.0, max, pct);
    }).collect(Collectors.toList());

    return ResponseEntity.ok(result);
  }

  // ── Coach Debrief Analytics ────────────────────────────────────────────────

  @GetMapping("/coach-debrief")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Coach debrief engagement and improvement metrics")
  public ResponseEntity<CoachDebriefAnalyticsResponse> getCoachDebriefAnalytics(
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();
    Instant effectiveFrom = from != null ? from : Instant.EPOCH;
    Instant effectiveTo   = to   != null ? to   : Instant.now();

    List<CoachDebriefSession> sessions = debriefSessionRepository
        .findByTenantIdAndDateRange(tenantId, effectiveFrom, effectiveTo);

    long started   = sessions.size();
    long completed = sessions.stream()
        .filter(s -> s.getStatus() == CoachDebriefStatus.COMPLETED).count();
    long skipped   = started - completed;

    Double avgImprovement = retryAttemptRepository.findAverageImprovementByTenantId(tenantId);
    double avgImprovementVal = avgImprovement != null
        ? Math.round(avgImprovement * 10.0) / 10.0 : 0.0;

    List<CoachRetryAttempt> retries = retryAttemptRepository.findByTenantId(tenantId);

    long strongImprovement = retries.stream()
        .filter(r -> r.getImprovement() >= 20).count();
    long requiresHuman = sessions.stream()
        .filter(s -> s.getStatus() == CoachDebriefStatus.COMPLETED
            && retries.stream()
               .noneMatch(r -> r.getDebriefSessionId().equals(s.getId()) && r.getImprovement() >= 5))
        .count();

    // Collect employee IDs from completed sessions
    List<UUID> employeeIds = sessions.stream()
        .map(CoachDebriefSession::getEmployeeId)
        .distinct().collect(Collectors.toList());
    Map<UUID, String> nameMap = userRepository.findAllById(employeeIds).stream()
        .collect(Collectors.toMap(User::getId, User::getFullName));

    List<EmployeeDebriefDetail> details = sessions.stream().map(s -> {
      CoachRetryAttempt retry = retries.stream()
          .filter(r -> r.getDebriefSessionId().equals(s.getId()))
          .findFirst().orElse(null);

      int origScore = 0;
      String empId = s.getEmployeeId().toString();
      try {
        var eval = evaluationRepository.findBySessionId(s.getRoleplaySessionId()).orElse(null);
        if (eval != null && eval.getOverallScore() != null) {
          origScore = eval.getOverallScore();
        }
      } catch (Exception ignored) {}

      return new EmployeeDebriefDetail(
          empId,
          nameMap.getOrDefault(s.getEmployeeId(), "Employee"),
          origScore,
          retry != null ? retry.getNewScore() : null,
          retry != null ? retry.getImprovement() : null,
          null,
          s.getStatus() == CoachDebriefStatus.COMPLETED,
          null
      );
    }).collect(Collectors.toList());

    return ResponseEntity.ok(new CoachDebriefAnalyticsResponse(
        started, completed, skipped,
        avgImprovementVal, null,
        requiresHuman, strongImprovement, details));
  }

  // ── Native SQL result helpers ───────────────────────────────────────────────

  private static UUID toUuid(Object obj) {
    if (obj == null) return null;
    if (obj instanceof UUID u) return u;
    return UUID.fromString(obj.toString());
  }

  private static Instant toInstant(Object obj) {
    if (obj == null) return Instant.EPOCH;
    if (obj instanceof Instant i) return i;
    if (obj instanceof Timestamp ts) return ts.toInstant();
    if (obj instanceof OffsetDateTime odt) return odt.toInstant();
    return Instant.EPOCH;
  }

  private static String toInstantString(Object obj) {
    if (obj == null) return null;
    return toInstant(obj).toString();
  }
}
