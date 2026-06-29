package in.thebotcompany.p2crm.ai.roleplay.controller;

import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardAnalyticsResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardBandDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardCategoryDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardInsightsDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardLeaderboardEntryDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardRecentSessionDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardScoreTrendDto;
import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardSummaryDto;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayPersona;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.projects.entity.Project;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.auth.entity.User;
import in.thebotcompany.p2crm.auth.repo.UserRepository;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.projects.repo.ProjectRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Single aggregate endpoint for the Role-Play Analytics dashboard.
 *
 * <p>Computes all KPIs, charts, leaderboard and recent sessions in one request
 * to reduce round-trips and ensure the page loads atomically.
 */
@RestController
@RequestMapping("/api/v1/roleplay/analytics")
@Tag(name = "Role-Play Analytics Dashboard", description = "Aggregate analytics for the Role-Play dashboard page")
public class RolePlayDashboardController {

    private static final Logger log = LoggerFactory.getLogger(RolePlayDashboardController.class);

    private static final int LEADERBOARD_MAX       = 10;
    private static final int RECENT_SESSIONS_MAX   = 5;
    private static final int MIN_SESSIONS_FOR_RANK = 1;
    private static final double COACHING_THRESHOLD = 60.0;

    private static final Map<String, String> CATEGORY_LABELS = new LinkedHashMap<>();
    private static final Map<String, String> BAND_LABELS     = new LinkedHashMap<>();

    static {
        CATEGORY_LABELS.put("OPENING_AND_PROFESSIONALISM", "Opening");
        CATEGORY_LABELS.put("LEAD_QUALIFICATION",          "Qualification");
        CATEGORY_LABELS.put("ACTIVE_LISTENING",            "Active Listening");
        CATEGORY_LABELS.put("PROJECT_KNOWLEDGE",           "Project Knowledge");
        CATEGORY_LABELS.put("OBJECTION_HANDLING",          "Objection Handling");
        CATEGORY_LABELS.put("COMMUNICATION_CLARITY",       "Communication");
        CATEGORY_LABELS.put("COMPLIANCE_AND_ACCURACY",     "Compliance");
        CATEGORY_LABELS.put("CLOSING_AND_NEXT_ACTION",     "Closing");

        BAND_LABELS.put("EXCELLENT",                  "Excellent");
        BAND_LABELS.put("VERY_GOOD",                  "Very Good");
        BAND_LABELS.put("GOOD",                       "Good");
        BAND_LABELS.put("DEVELOPING",                 "Developing");
        BAND_LABELS.put("NEEDS_IMPROVEMENT",          "Needs Improvement");
        BAND_LABELS.put("CRITICAL_COACHING_REQUIRED", "Critical Coaching");
        BAND_LABELS.put("POOR",                       "Poor");
        BAND_LABELS.put("AVERAGE",                    "Average");
    }

    private final RolePlaySessionRepository    sessionRepo;
    private final RolePlayEvaluationRepository evalRepo;
    private final RolePlayCategoryScoreRepository categoryRepo;
    private final RolePlayScenarioRepository   scenarioRepo;
    private final RolePlayPersonaRepository    personaRepo;
    private final UserRepository               userRepo;
    private final ProjectRepository            projectRepo;

    public RolePlayDashboardController(
            RolePlaySessionRepository sessionRepo,
            RolePlayEvaluationRepository evalRepo,
            RolePlayCategoryScoreRepository categoryRepo,
            RolePlayScenarioRepository scenarioRepo,
            RolePlayPersonaRepository personaRepo,
            UserRepository userRepo,
            ProjectRepository projectRepo) {
        this.sessionRepo  = sessionRepo;
        this.evalRepo     = evalRepo;
        this.categoryRepo = categoryRepo;
        this.scenarioRepo = scenarioRepo;
        this.personaRepo  = personaRepo;
        this.userRepo     = userRepo;
        this.projectRepo  = projectRepo;
    }

    /**
     * Returns the full analytics payload for the dashboard page.
     *
     * @param range        7d | 30d | 90d | all (default 30d)
     * @param projectId    optional project scope
     * @param scenarioId   optional scenario scope
     * @param languageCode optional language filter (e.g. en-IN, hi-IN)
     * @param employeeId   optional employee scope; forced to caller's own ID for SALES_EXECUTIVE
     */
    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR','SALES_EXECUTIVE')")
    @Operation(summary = "Aggregate analytics dashboard payload")
    public ResponseEntity<DashboardAnalyticsResponse> getDashboard(
            @RequestParam(defaultValue = "30d") String range,
            @RequestParam(required = false) UUID projectId,
            @RequestParam(required = false) UUID scenarioId,
            @RequestParam(required = false) String languageCode,
            @RequestParam(required = false) UUID employeeId,
            @AuthenticationPrincipal UUID currentUserId) {

        UUID tenantId = TenantContextHolder.getTenantId();
        Instant start = Instant.now();

        // ── RBAC: SALES_EXECUTIVE may only see their own data ──────────────────
        boolean isSalesExecutive = SecurityContextHolder.getContext().getAuthentication()
                .getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().endsWith("SALES_EXECUTIVE"));
        if (isSalesExecutive) {
            employeeId = currentUserId;
        }

        Instant now    = start;
        Instant toDate = now; // upper bound is always now

        // ── Date boundaries ────────────────────────────────────────────────────
        // fromDate is never null — "all" uses Instant.EPOCH as an unbounded sentinel
        Instant fromDate     = computeFromDate(range, now);
        boolean canCompare   = !range.equals("all");
        // Previous-period bounds (non-null only when canCompare=true)
        Instant prevFromDate = canCompare ? computePrevFromDate(range, fromDate, now) : fromDate;
        Instant prevToDate   = fromDate; // previous period ends where current period begins

        // ── 1. Current-period counts ───────────────────────────────────────────
        long currSessions     = sessionRepo.countByStatus(tenantId, RolePlayStatus.COMPLETED, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        long currParticipants = sessionRepo.countDistinctParticipants(tenantId, RolePlayStatus.COMPLETED, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        Double currAvgScore   = evalRepo.findAverageScoreInRange(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        double avgScore       = currAvgScore != null ? round1(currAvgScore) : 0.0;

        // ── 2. Previous-period counts (for comparison) ─────────────────────────
        Double sessionsChangePct   = null;
        Double scoreChangePts      = null;
        Long   participantsChange  = null;

        if (canCompare) {
            long prevSessions     = sessionRepo.countByStatus(tenantId, RolePlayStatus.COMPLETED, employeeId, projectId, scenarioId, languageCode, prevFromDate, prevToDate);
            long prevParticipants = sessionRepo.countDistinctParticipants(tenantId, RolePlayStatus.COMPLETED, employeeId, projectId, scenarioId, languageCode, prevFromDate, prevToDate);
            Double prevAvgScore   = evalRepo.findAverageScoreInRange(tenantId, employeeId, projectId, scenarioId, languageCode, prevFromDate, prevToDate);

            if (prevSessions > 0) {
                sessionsChangePct = round1((double)(currSessions - prevSessions) / prevSessions * 100.0);
            }
            participantsChange = currParticipants - prevParticipants;

            if (prevAvgScore != null && currAvgScore != null) {
                scoreChangePts = round1(avgScore - round1(prevAvgScore));
            }
        }

        // ── 3. Top scorer ──────────────────────────────────────────────────────
        Integer topScore           = null;
        String  topScoreEmployeeId = null;
        String  topScoreName       = null;

        List<Object[]> topScoreRows = sessionRepo.findTopScoreRows(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        if (!topScoreRows.isEmpty()) {
            Object[] topRow     = topScoreRows.get(0);
            topScore            = topRow[1] != null ? ((Number) topRow[1]).intValue() : null;
            topScoreEmployeeId  = topRow[0] != null ? topRow[0].toString() : null;

            if (topScoreEmployeeId != null) {
                topScoreName = userRepo.findById(UUID.fromString(topScoreEmployeeId))
                        .map(User::getFullName).orElse("Employee");
            }
        }

        DashboardSummaryDto summary = new DashboardSummaryDto(
                currSessions, sessionsChangePct,
                avgScore, scoreChangePts,
                currParticipants, participantsChange,
                topScore, topScoreEmployeeId, topScoreName,
                canCompare);

        // ── 4. Score trend ─────────────────────────────────────────────────────
        List<DashboardScoreTrendDto> scoreTrend = buildScoreTrend(
                tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate, range);

        // ── 5. Performance bands ───────────────────────────────────────────────
        List<DashboardBandDto> bands = buildBands(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);

        // ── 6. Category performance ────────────────────────────────────────────
        List<DashboardCategoryDto> categories = buildCategories(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);

        // ── 7. Leaderboard ─────────────────────────────────────────────────────
        List<DashboardLeaderboardEntryDto> leaderboard = buildLeaderboard(tenantId, projectId, scenarioId, languageCode, fromDate, toDate);

        // ── 8. Recent sessions ─────────────────────────────────────────────────
        List<DashboardRecentSessionDto> recentSessions = buildRecentSessions(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);

        // ── 9. Insights ────────────────────────────────────────────────────────
        DashboardInsightsDto insights = buildInsights(categories, leaderboard);

        DashboardAnalyticsResponse response = new DashboardAnalyticsResponse(
                summary, scoreTrend, bands, categories, leaderboard, recentSessions,
                insights, now.toString());

        log.info("event=roleplay_analytics_loaded tenantId={} userId={} range={} durationMs={} sessionsCompleted={}",
                tenantId, currentUserId, range,
                java.time.Duration.between(start, Instant.now()).toMillis(),
                currSessions);

        return ResponseEntity.ok(response);
    }

    // ── Private helpers ────────────────────────────────────────────────────────

    private List<DashboardScoreTrendDto> buildScoreTrend(
            UUID tenantId, UUID employeeId, UUID projectId,
            UUID scenarioId, String languageCode,
            Instant fromDate, Instant toDate, String range) {

        List<Object[]> raw = evalRepo.findScoreTrendDataWithParticipants(
                tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);

        if (raw.isEmpty()) return List.of();

        // Group bucket key → {scores list, participants set}
        record Bucket(List<Integer> scores, Set<UUID> participants) {}
        Map<String, Bucket> buckets = new TreeMap<>();

        for (Object[] row : raw) {
            Instant ts      = toInstant(row[0]);
            int     score   = ((Number) row[1]).intValue();
            UUID    empId   = toUuid(row[2]);
            LocalDate date  = LocalDate.ofInstant(ts, ZoneOffset.UTC);
            String key      = toBucketKey(date, range);
            buckets.computeIfAbsent(key, k -> new Bucket(new ArrayList<>(), new HashSet<>()))
                   .scores().add(score);
            buckets.get(key).participants().add(empId);
        }

        DateTimeFormatter dayFmt   = DateTimeFormatter.ofPattern("d MMM");
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("MMM yyyy");

        return buckets.entrySet().stream().map(e -> {
            String key    = e.getKey();
            Bucket bucket = e.getValue();
            double avg    = bucket.scores().stream().mapToInt(Integer::intValue).average().orElse(0);
            String label  = toBucketLabel(key, range, dayFmt, monthFmt);
            return new DashboardScoreTrendDto(
                    key, label, round1(avg), bucket.scores().size(), bucket.participants().size());
        }).collect(Collectors.toList());
    }

    private String toBucketKey(LocalDate date, String range) {
        return switch (range) {
            case "7d", "30d" -> date.toString();               // daily: "2026-06-16"
            case "90d"       -> date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString(); // weekly
            default          -> date.withDayOfMonth(1).toString(); // monthly
        };
    }

    private String toBucketLabel(String key, String range,
            DateTimeFormatter dayFmt, DateTimeFormatter monthFmt) {
        LocalDate d = LocalDate.parse(key);
        return switch (range) {
            case "7d", "30d" -> d.format(dayFmt);
            case "90d"       -> d.format(dayFmt) + "–" + d.plusDays(6).format(dayFmt);
            default          -> YearMonth.from(d).format(monthFmt);
        };
    }

    private List<DashboardBandDto> buildBands(
            UUID tenantId, UUID employeeId, UUID projectId,
            UUID scenarioId, String languageCode, Instant fromDate, Instant toDate) {

        List<Object[]> rows = evalRepo.findBandDistribution(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        if (rows.isEmpty()) return List.of();

        long total = rows.stream().mapToLong(r -> ((Number) r[1]).longValue()).sum();
        return rows.stream()
                .map(r -> {
                    String band  = r[0].toString();
                    long   count = ((Number) r[1]).longValue();
                    double pct   = total > 0 ? round1((double) count / total * 100.0) : 0.0;
                    return new DashboardBandDto(band, BAND_LABELS.getOrDefault(band, band), count, pct);
                })
                .sorted(Comparator.comparingInt(b -> bandSortOrder(b.band())))
                .collect(Collectors.toList());
    }

    private int bandSortOrder(String band) {
        return switch (band) {
            case "EXCELLENT"                  -> 0;
            case "VERY_GOOD"                  -> 1;
            case "GOOD"                       -> 2;
            case "DEVELOPING"                 -> 3;
            case "NEEDS_IMPROVEMENT"          -> 4;
            case "CRITICAL_COACHING_REQUIRED" -> 5;
            default                           -> 9;
        };
    }

    private List<DashboardCategoryDto> buildCategories(
            UUID tenantId, UUID employeeId, UUID projectId,
            UUID scenarioId, String languageCode, Instant fromDate, Instant toDate) {

        List<Object[]> rows = categoryRepo.findCategoryAverages(tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate);
        return rows.stream().map(r -> {
            String cat = r[0].toString();
            double avg = r[1] != null ? ((Number) r[1]).doubleValue() : 0.0;
            double max = r[2] != null ? ((Number) r[2]).doubleValue() : 1.0;
            double pct = max > 0 ? round1(avg / max * 100.0) : 0.0;
            return new DashboardCategoryDto(
                    cat,
                    CATEGORY_LABELS.getOrDefault(cat, cat),
                    round1(avg), max, pct);
        }).collect(Collectors.toList());
    }

    private List<DashboardLeaderboardEntryDto> buildLeaderboard(
            UUID tenantId, UUID projectId, UUID scenarioId, String languageCode, Instant fromDate, Instant toDate) {

        List<Object[]> rows = sessionRepo.findTeamSummary(tenantId, projectId, scenarioId, languageCode, fromDate, toDate);

        // Collect employee IDs for batch name lookup
        List<UUID> empIds = rows.stream()
                .map(r -> toUuid(r[0]))
                .collect(Collectors.toList());

        Map<UUID, String> nameMap = userRepo.findAllById(empIds).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));

        List<DashboardLeaderboardEntryDto> entries = new ArrayList<>();
        int rank = 0;
        for (Object[] r : rows) {
            UUID   empId    = toUuid(r[0]);
            long   sessions = ((Number) r[1]).longValue();
            if (sessions < MIN_SESSIONS_FOR_RANK) continue;
            double avg      = r[2] != null ? round1(((Number) r[2]).doubleValue()) : 0.0;
            int    best     = r[3] != null ? ((Number) r[3]).intValue() : 0;
            String lastAt   = toInstantString(r[4]);
            String name     = nameMap.getOrDefault(empId, "Employee");

            entries.add(new DashboardLeaderboardEntryDto(
                    ++rank, empId.toString(), name, initials(name),
                    sessions, avg, best, lastAt));

            if (entries.size() >= LEADERBOARD_MAX) break;
        }
        return entries;
    }

    private List<DashboardRecentSessionDto> buildRecentSessions(
            UUID tenantId, UUID employeeId, UUID projectId,
            UUID scenarioId, String languageCode, Instant fromDate, Instant toDate) {

        List<RolePlaySession> sessions = sessionRepo.findRecentForDashboard(
                tenantId, employeeId, projectId, scenarioId, languageCode, fromDate, toDate,
                PageRequest.of(0, RECENT_SESSIONS_MAX));

        if (sessions.isEmpty()) return List.of();

        // Batch lookups
        List<UUID> sessionIds = sessions.stream().map(RolePlaySession::getId).collect(Collectors.toList());
        List<UUID> empIds     = sessions.stream().map(RolePlaySession::getEmployeeId).distinct().collect(Collectors.toList());
        List<UUID> scenIds    = sessions.stream().map(RolePlaySession::getScenarioId).distinct().collect(Collectors.toList());
        List<UUID> personaIds = sessions.stream().map(RolePlaySession::getPersonaId).distinct().collect(Collectors.toList());
        List<UUID> projectIds = sessions.stream().map(RolePlaySession::getProjectId).distinct().collect(Collectors.toList());

        Map<UUID, String> empNames     = userRepo.findAllById(empIds).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        Map<UUID, String> scenNames    = scenarioRepo.findAllById(scenIds).stream()
                .collect(Collectors.toMap(RolePlayScenario::getId, RolePlayScenario::getName));
        Map<UUID, String> personaNames = personaRepo.findAllById(personaIds).stream()
                .collect(Collectors.toMap(RolePlayPersona::getId, RolePlayPersona::getName));
        Map<UUID, String> projectNames = projectRepo.findAllById(projectIds).stream()
                .collect(Collectors.toMap(Project::getId, Project::getName));

        Map<UUID, RolePlayEvaluation> evalBySession = evalRepo.findBySessionIdIn(sessionIds).stream()
                .collect(Collectors.toMap(RolePlayEvaluation::getSessionId, e -> e));

        return sessions.stream().map(s -> {
            RolePlayEvaluation eval = evalBySession.get(s.getId());
            Long duration = (s.getStartedAt() != null && s.getCompletedAt() != null)
                    ? s.getCompletedAt().getEpochSecond() - s.getStartedAt().getEpochSecond()
                    : null;
            return new DashboardRecentSessionDto(
                    s.getId().toString(),
                    empNames.getOrDefault(s.getEmployeeId(), "Employee"),
                    scenNames.getOrDefault(s.getScenarioId(), "Session"),
                    personaNames.getOrDefault(s.getPersonaId(), "Customer"),
                    projectNames.getOrDefault(s.getProjectId(), "Project"),
                    s.getDifficulty().name(),
                    s.getLanguageCode(),
                    duration,
                    eval != null ? eval.getOverallScore() : null,
                    eval != null && eval.getPerformanceBand() != null ? eval.getPerformanceBand().name() : null,
                    s.getStatus().name(),
                    s.getEvaluationStatus().name(),
                    s.getCompletedAt() != null ? s.getCompletedAt().toString() : null);
        }).collect(Collectors.toList());
    }

    private DashboardInsightsDto buildInsights(
            List<DashboardCategoryDto> categories,
            List<DashboardLeaderboardEntryDto> leaderboard) {

        if (categories.isEmpty()) {
            long needsCoaching = leaderboard.stream()
                    .filter(e -> e.averageScore() < COACHING_THRESHOLD).count();
            return new DashboardInsightsDto(null, null, 0, null, null, 0, needsCoaching);
        }

        DashboardCategoryDto strongest = categories.stream()
                .max(Comparator.comparingDouble(DashboardCategoryDto::percentage)).orElseThrow();
        DashboardCategoryDto weakest   = categories.stream()
                .min(Comparator.comparingDouble(DashboardCategoryDto::percentage)).orElseThrow();

        long needsCoaching = leaderboard.stream()
                .filter(e -> e.averageScore() < COACHING_THRESHOLD).count();

        return new DashboardInsightsDto(
                strongest.category(), strongest.label(), strongest.percentage(),
                weakest.category(), weakest.label(), weakest.percentage(),
                needsCoaching);
    }

    // ── Utilities ──────────────────────────────────────────────────────────────

    private Instant computeFromDate(String range, Instant now) {
        return switch (range) {
            case "7d"  -> now.minusSeconds(7L  * 86_400);
            case "30d" -> now.minusSeconds(30L * 86_400);
            case "90d" -> now.minusSeconds(90L * 86_400);
            default    -> Instant.EPOCH; // "all" — cover everything from epoch
        };
    }

    private Instant computePrevFromDate(String range, Instant fromDate, Instant now) {
        return switch (range) {
            case "7d"  -> fromDate.minusSeconds(7L  * 86_400);
            case "30d" -> fromDate.minusSeconds(30L * 86_400);
            case "90d" -> fromDate.minusSeconds(90L * 86_400);
            default    -> null;
        };
    }

    private double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private String initials(String name) {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return (parts[0].charAt(0) + "" + parts[parts.length - 1].charAt(0)).toUpperCase();
    }

    // ── Native SQL result type helpers ─────────────────────────────────────────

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
