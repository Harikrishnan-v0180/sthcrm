package in.thebotcompany.p2crm.dashboard.service;

import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.auth.entity.UserRole;
import in.thebotcompany.p2crm.auth.repo.UserRepository;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.*;
import in.thebotcompany.p2crm.leads.entity.LeadStage;
import in.thebotcompany.p2crm.leads.repo.LeadRepository;
import in.thebotcompany.p2crm.pipeline.repo.LeadStageHistoryRepository;
import in.thebotcompany.p2crm.pipeline.repo.PipelineStageRepository;
import in.thebotcompany.p2crm.tasks.entity.TaskStatus;
import in.thebotcompany.p2crm.tasks.repo.TaskRepository;
import in.thebotcompany.p2crm.visits.repo.SiteVisitRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class IntelligenceDashboardService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @PersistenceContext
    private EntityManager em;

    private final LeadRepository leadRepository;
    private final SiteVisitRepository siteVisitRepository;
    private final TaskRepository taskRepository;
    private final PipelineStageRepository pipelineStageRepository;
    private final UserRepository userRepository;
    private final LeadStageHistoryRepository historyRepository;
    private final RolePlaySessionRepository roleplaySessionRepository;

    public IntelligenceDashboardService(
            LeadRepository leadRepository,
            SiteVisitRepository siteVisitRepository,
            TaskRepository taskRepository,
            PipelineStageRepository pipelineStageRepository,
            UserRepository userRepository,
            LeadStageHistoryRepository historyRepository,
            RolePlaySessionRepository roleplaySessionRepository) {
        this.leadRepository = leadRepository;
        this.siteVisitRepository = siteVisitRepository;
        this.taskRepository = taskRepository;
        this.pipelineStageRepository = pipelineStageRepository;
        this.userRepository = userRepository;
        this.historyRepository = historyRepository;
        this.roleplaySessionRepository = roleplaySessionRepository;
    }

    // ── Snapshot ────────────────────────────────────────────────────────────────

    public DashboardSnapshotResponse snapshot() {
        return new DashboardSnapshotResponse(
            tickers(), kpis(), funnel(), bookingConversion(),
            collectionsProgress(), revenueLeakage(), Instant.now());
    }

    // ── Tickers ─────────────────────────────────────────────────────────────────

    public TickersResponse tickers() {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant now = Instant.now();
        Instant thirtyAgo     = today.minusDays(30).atStartOfDay(IST).toInstant();
        Instant sixtyAgo      = today.minusDays(60).atStartOfDay(IST).toInstant();
        Instant monthStart    = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant prevMonStart  = today.minusMonths(1).withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant prevMonEnd    = monthStart;

        long hotNow  = countHotLeads(tenantId, thirtyAgo, now);
        long hotPrev = countHotLeads(tenantId, sixtyAgo, thirtyAgo);
        TickerCard hotLeads = buildTicker("hot_leads", "Hot Leads",
            String.valueOf(hotNow), hotNow, hotPrev, "vs previous 30 days");

        long bkNow  = countBookings(tenantId, thirtyAgo, now);
        long bkPrev = countBookings(tenantId, sixtyAgo, thirtyAgo);
        TickerCard bookingVelocity = buildTicker("booking_velocity", "Booking Velocity",
            bkNow + " bookings", bkNow, bkPrev, "vs previous 30 days");

        BigDecimal[] coll = collectionRates(tenantId, monthStart, prevMonStart, prevMonEnd);
        TickerCard collectionRate = buildTickerBD("collection_rate", "Collection Rate",
            coll[0].setScale(1, RoundingMode.HALF_UP) + "%", coll[0], coll[1], "vs previous month");

        List<Object[]> stageCounts = leadRepository.countLeadsByStageForTenant(tenantId);
        long qualNow  = stageCount(stageCounts, LeadStage.qualified);
        long convNow  = countBookings(tenantId, thirtyAgo, now);
        long convPrev = countBookings(tenantId, sixtyAgo, thirtyAgo);
        long qualHist = historyRepository.countByTenantIdAndToStage(tenantId, "qualified");
        BigDecimal convRateNow  = rate(convNow, Math.max(qualNow, 1));
        BigDecimal convRatePrev = rate(convPrev, Math.max(qualHist / 2, 1));
        TickerCard conversionTrend = buildTickerBD("conversion_trend", "Conversion Trend",
            convRateNow.setScale(1, RoundingMode.HALF_UP) + "%", convRateNow, convRatePrev, "vs previous 30 days");

        long svSched  = siteVisitRepository.countByTenantInRange(tenantId, thirtyAgo, now);
        long svComp   = siteVisitRepository.countCompletedByTenantInRange(tenantId, thirtyAgo, now);
        long svSchedP = siteVisitRepository.countByTenantInRange(tenantId, sixtyAgo, thirtyAgo);
        long svCompP  = siteVisitRepository.countCompletedByTenantInRange(tenantId, sixtyAgo, thirtyAgo);
        TickerCard siteVisitRate = buildTickerBD("site_visit_rate", "Site-Visit Rate",
            rate(svComp, Math.max(svSched, 1)).setScale(1, RoundingMode.HALF_UP) + "%",
            rate(svComp, Math.max(svSched, 1)), rate(svCompP, Math.max(svSchedP, 1)),
            "vs previous 30 days");

        long revNow  = countBookings(tenantId, monthStart, now);
        long revPrev = countBookings(tenantId, prevMonStart, prevMonEnd);
        TickerCard revenueMomentum = buildTicker("revenue_momentum", "Revenue Momentum",
            revNow + " bookings", revNow, revPrev, "vs previous month");

        return new TickersResponse(hotLeads, bookingVelocity, collectionRate,
            conversionTrend, siteVisitRate, revenueMomentum, Instant.now());
    }

    // ── KPIs ─────────────────────────────────────────────────────────────────────

    public KpisResponse kpis() {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant now = Instant.now();
        Instant monthStart    = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant prevMonStart  = today.minusMonths(1).withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant prevMonEnd    = monthStart;
        Instant dayStart      = today.atStartOfDay(IST).toInstant();
        Instant prevDayStart  = today.minusDays(1).atStartOfDay(IST).toInstant();

        List<Object[]> stageCounts = leadRepository.countLeadsByStageForTenant(tenantId);
        long pipelineNow  = stageCounts.stream().mapToLong(r -> (Long) r[1]).sum();
        long pipelinePrev = leadRepository.countCreatedInRange(tenantId, prevMonStart, prevMonEnd);
        KpiCard pipelineCard = buildKpiCard("pipeline_total", "Pipeline Total",
            String.valueOf(pipelineNow), String.valueOf(pipelinePrev),
            pct(pipelineNow, Math.max(pipelinePrev, 1)), "/leads", "Active leads");

        long visitsTd   = siteVisitRepository.countByTenantInRange(tenantId, dayStart, now);
        long visitsPrev = siteVisitRepository.countByTenantInRange(tenantId, prevDayStart, dayStart);
        KpiCard visitsCard = buildKpiCard("visits_today", "Visits Today",
            String.valueOf(visitsTd), String.valueOf(visitsPrev),
            pct(visitsTd, Math.max(visitsPrev, 1)), "/visits", "Site visits today");

        long bkNow  = countBookings(tenantId, monthStart, now);
        long bkPrev = countBookings(tenantId, prevMonStart, prevMonEnd);
        KpiCard bookingsCard = buildKpiCard("bookings_month", "Bookings This Month",
            String.valueOf(bkNow), String.valueOf(bkPrev),
            pct(bkNow, Math.max(bkPrev, 1)), "/leads?stage=booked", "Bookings current month");

        long qualAll   = historyRepository.countByTenantIdAndToStage(tenantId, "qualified");
        long bookedAll = historyRepository.countByTenantIdAndToStage(tenantId, "booked");
        KpiCard convCard = buildKpiCard("team_conversion", "Team Conversion",
            rate(bookedAll, Math.max(qualAll, 1)).setScale(1, RoundingMode.HALF_UP) + "%", "",
            BigDecimal.ZERO, "/reports", "Booked / qualified leads");

        long colNow  = sumReceiptsInRange(tenantId, monthStart, now);
        long colPrev = sumReceiptsInRange(tenantId, prevMonStart, prevMonEnd);
        KpiCard collectionsCard = buildKpiCard("collections_month", "Collections This Month",
            formatCrore(colNow), formatCrore(colPrev),
            pct(colNow, Math.max(colPrev, 1)), "/reports", "Amount received this month");

        long outstanding = sumOutstanding(tenantId);
        KpiCard outstandingCard = buildKpiCard("outstanding", "Outstanding Amount",
            formatCrore(outstanding), "", BigDecimal.ZERO, "/reports", "Total overdue demands");

        long newLdTd   = leadRepository.countCreatedInRange(tenantId, dayStart, now);
        long newLdYest = leadRepository.countCreatedInRange(tenantId, prevDayStart, dayStart);
        KpiCard newLeadsCard = buildKpiCard("new_leads", "New Leads",
            String.valueOf(newLdTd), String.valueOf(newLdYest),
            pct(newLdTd, Math.max(newLdYest, 1)), "/leads?filter=today", "Leads created today");

        long activeProjects = countProjectsByTenant(tenantId);
        KpiCard projectsCard = buildKpiCard("active_projects", "Active Projects",
            String.valueOf(activeProjects), "", BigDecimal.ZERO, "/projects", "Live projects");

        return new KpisResponse(pipelineCard, visitsCard, bookingsCard, convCard,
            collectionsCard, outstandingCard, newLeadsCard, projectsCard, Instant.now());
    }

    // ── Pipeline funnel ───────────────────────────────────────────────────────────

    public FunnelResponse funnel() {
        UUID tenantId = TenantContextHolder.getTenantId();

        List<Object[]> stageCounts = leadRepository.countLeadsByStageForTenant(tenantId);
        Map<String, Long> countMap = stageCounts.stream()
            .collect(Collectors.toMap(r -> ((LeadStage) r[0]).name(), r -> (Long) r[1]));

        var pipelineStages = pipelineStageRepository
            .findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(tenantId);
        Map<String, String> displayNames = pipelineStages.stream()
            .collect(Collectors.toMap(ps -> ps.getName(), ps -> ps.getDisplayName()));

        LeadStage[] orderedStages = {
            LeadStage.fresh, LeadStage.contacted, LeadStage.qualified,
            LeadStage.site_visit_scheduled, LeadStage.site_visited,
            LeadStage.negotiation, LeadStage.booking, LeadStage.booked, LeadStage.lost
        };
        String[] colors = {
            "#6366f1", "#8b5cf6", "#a78bfa", "#7c3aed",
            "#5b21b6", "#4338ca", "#3730a3", "#16a34a", "#dc2626"
        };

        long initial = Math.max(countMap.getOrDefault("fresh", 0L)
            + countMap.getOrDefault("contacted", 0L), 1);

        List<FunnelStageDetail> stages = new ArrayList<>();
        long prev = initial;
        for (int i = 0; i < orderedStages.length; i++) {
            LeadStage ls = orderedStages[i];
            long count   = countMap.getOrDefault(ls.name(), 0L);
            String disp  = displayNames.getOrDefault(ls.name(), ls.name().replace("_", " "));
            BigDecimal dropOff = prev == 0 ? BigDecimal.ZERO
                : BigDecimal.valueOf(100).subtract(pct(count, prev)).max(BigDecimal.ZERO);
            Double avgDays = historyRepository.avgTimeInStage(tenantId, ls.name());
            double dDisplay = avgDays != null ? Math.round(avgDays / 86400.0 * 10.0) / 10.0 : 0;

            stages.add(new FunnelStageDetail(ls.name(), disp, count, pct(count, initial),
                dropOff, avgDays != null ? dDisplay : null,
                0L, colors[Math.min(i, colors.length - 1)], "/leads?stage=" + ls.name()));
            prev = count;
        }

        return new FunnelResponse(stages, stages.stream().mapToLong(FunnelStageDetail::count).sum(),
            Instant.now());
    }

    // ── Booking conversion ────────────────────────────────────────────────────────

    public BookingConversionResponse bookingConversion() {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant monthStart   = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant prevMonStart = today.minusMonths(1).withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant now = Instant.now();

        Map<String, Long> countMap = leadRepository.countLeadsByStageForTenant(tenantId).stream()
            .collect(Collectors.toMap(r -> ((LeadStage) r[0]).name(), r -> (Long) r[1]));
        long booked      = countMap.getOrDefault("booked", 0L);
        long negotiation = countMap.getOrDefault("negotiation", 0L);
        long qualified   = countMap.getOrDefault("qualified", 0L);
        long lost        = countMap.getOrDefault("lost", 0L);
        long total = Math.max(booked + negotiation + qualified + lost, 1);

        long bookedPrev = countBookings(tenantId, prevMonStart, monthStart);
        long qualHist   = historyRepository.countByTenantIdAndToStage(tenantId, "qualified");
        long bookedNow  = countBookings(tenantId, monthStart, now);
        BigDecimal convNow  = rate(bookedNow, Math.max(total, 1));
        BigDecimal convPrev = rate(bookedPrev, Math.max(qualHist, 1));

        return new BookingConversionResponse(booked, negotiation, qualified, lost, total,
            rate(booked, total), convPrev, convNow.subtract(convPrev), "All time", Instant.now());
    }

    // ── Collections progress ───────────────────────────────────────────────────────

    public CollectionsProgressResponse collectionsProgress() {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant now = Instant.now();

        long demanded  = sumDemandsInRange(tenantId, monthStart, now);
        long collected = sumReceiptsInRange(tenantId, monthStart, now);
        long overdue   = sumOverdueDemands(tenantId);
        long remaining = Math.max(0L, demanded - collected);
        BigDecimal pct = demanded == 0 ? BigDecimal.ZERO
            : BigDecimal.valueOf(collected * 100.0 / demanded).setScale(1, RoundingMode.HALF_UP);

        return new CollectionsProgressResponse(demanded, collected, remaining,
            pct, overdue, demanded, "This month", Instant.now());
    }

    // ── Revenue series (main chart) ────────────────────────────────────────────────

    public RevenuePipelineSeriesResponse revenueSeries(String metric, String period) {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        int days = switch (period != null ? period : "1M") {
            case "1D"  -> 1;
            case "7D"  -> 7;
            case "3M"  -> 90;
            case "6M"  -> 180;
            case "YTD" -> today.getDayOfYear();
            case "1Y"  -> 365;
            default    -> 30;
        };
        LocalDate from = today.minusDays(days);

        List<SeriesPoint> trend = new ArrayList<>();
        for (int i = 0; i <= days; i++) {
            LocalDate d = from.plusDays(i);
            LocalDate p = d.minusDays(days);
            trend.add(new SeriesPoint(d.toString(),
                countBookings(tenantId, d.atStartOfDay(IST).toInstant(), d.plusDays(1).atStartOfDay(IST).toInstant()),
                countBookings(tenantId, p.atStartOfDay(IST).toInstant(), p.plusDays(1).atStartOfDay(IST).toInstant()),
                null, null, null));
        }

        List<OhlcPoint> ohlc = queryOhlcSeries(tenantId, from, today);
        if (ohlc.isEmpty()) ohlc = buildOhlcFromTrend(trend);
        List<ForecastPoint> fc = buildSimpleForecast(trend);

        long curr = trend.stream().mapToLong(SeriesPoint::value).sum();
        long prev = trend.stream().mapToLong(s -> s.previousValue() != null ? s.previousValue() : 0L).sum();

        return new RevenuePipelineSeriesResponse(
            metric != null ? metric : "Bookings", period != null ? period : "1M",
            trend, ohlc, fc, curr, prev, changePct(curr, prev), Instant.now());
    }

    // ── Site visit trend ───────────────────────────────────────────────────────────

    public SiteVisitTrendResponse siteVisitTrend(String period) {
        UUID tenantId = TenantContextHolder.getTenantId();
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"));
        ZonedDateTime from = switch (period) {
            case "7D" -> now.minusDays(7);
            case "3M" -> now.minusMonths(3);
            default   -> now.minusMonths(1); // 1M default
        };
        Instant fromI = from.toInstant();
        Instant toI   = now.toInstant();

        // Native query: group site visits by date and status
        List<SiteVisitPoint> series = new ArrayList<>();
        int totalScheduled = 0, totalCompleted = 0, totalNoShow = 0, totalRescheduled = 0, totalConverted = 0;
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery("""
                SELECT DATE(sv.scheduled_at AT TIME ZONE 'Asia/Kolkata') AS visit_date,
                       COUNT(*) FILTER (WHERE sv.status IN ('SCHEDULED','CONFIRMED','IN_PROGRESS','COMPLETED','NO_SHOW','RESCHEDULED')) AS scheduled,
                       COUNT(*) FILTER (WHERE sv.status = 'COMPLETED') AS completed,
                       COUNT(*) FILTER (WHERE sv.status = 'NO_SHOW') AS no_show,
                       COUNT(*) FILTER (WHERE sv.status = 'RESCHEDULED') AS rescheduled,
                       COUNT(*) FILTER (WHERE sv.status = 'COMPLETED' AND EXISTS (
                           SELECT 1 FROM leads l WHERE l.id = sv.lead_id AND l.current_stage = 'booked' AND l.deleted_at IS NULL
                       )) AS converted
                FROM site_visits sv
                WHERE sv.tenant_id = :tenantId
                  AND sv.deleted_at IS NULL
                  AND sv.scheduled_at >= :from
                  AND sv.scheduled_at <= :to
                GROUP BY visit_date
                ORDER BY visit_date ASC
            """)
            .setParameter("tenantId", tenantId)
            .setParameter("from", fromI)
            .setParameter("to", toI)
            .getResultList();

            for (Object[] r : rows) {
                String date = r[0].toString();
                int sched  = r[1] != null ? ((Number)r[1]).intValue() : 0;
                int comp   = r[2] != null ? ((Number)r[2]).intValue() : 0;
                int ns     = r[3] != null ? ((Number)r[3]).intValue() : 0;
                int resch  = r[4] != null ? ((Number)r[4]).intValue() : 0;
                int conv   = r[5] != null ? ((Number)r[5]).intValue() : 0;
                series.add(new SiteVisitPoint(date, sched, comp, ns, resch, conv));
                totalScheduled  += sched;
                totalCompleted  += comp;
                totalNoShow     += ns;
                totalRescheduled += resch;
                totalConverted  += conv;
            }
        } catch (Exception ignored) {}

        BigDecimal completionRate = totalScheduled > 0
            ? BigDecimal.valueOf(totalCompleted * 100.0 / totalScheduled).setScale(1, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;
        BigDecimal conversionRate = totalCompleted > 0
            ? BigDecimal.valueOf(totalConverted * 100.0 / totalCompleted).setScale(1, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;

        return new SiteVisitTrendResponse(series, totalScheduled, totalCompleted,
            totalNoShow, totalRescheduled, totalConverted,
            completionRate, conversionRate, period, Instant.now().toString());
    }

    // ── Team performance ───────────────────────────────────────────────────────────

    public TeamPerformanceResponse teamPerformance(String rankBy, String period) {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
        Instant now = Instant.now();

        var executives = userRepository.findActiveByTenantIdAndRoleIn(tenantId,
            List.of(UserRole.SALES_EXECUTIVE, UserRole.TELE_CALLER, UserRole.TEAM_LEAD));

        List<ExecutiveRankItem> ranked = new ArrayList<>();
        for (var user : executives) {
            long leads    = countLeadsAssignedToUser(tenantId, user.getId());
            long followUps = taskRepository.countByAssignedUserIdAndStatusAndDeletedAtIsNull(
                user.getId(), TaskStatus.done);
            long visits   = siteVisitRepository.countByExecutiveInRange(tenantId, user.getId(), monthStart, now);
            long bookings = countBookingsByUser(tenantId, user.getId(), monthStart, now);
            ranked.add(new ExecutiveRankItem(0, user.getId().toString(), user.getFullName(),
                null, leads, followUps, visits, bookings, 0L, 0L,
                rate(bookings, Math.max(leads, 1)), null, List.of(), "NEUTRAL"));
        }

        ranked.sort((a, b) -> Long.compare(b.bookings(), a.bookings()));
        List<ExecutiveRankItem> withRank = new ArrayList<>();
        for (int i = 0; i < ranked.size(); i++) {
            ExecutiveRankItem e = ranked.get(i);
            withRank.add(new ExecutiveRankItem(i + 1, e.userId(), e.name(), e.avatarUrl(),
                e.leadsAssigned(), e.followUpsCompleted(), e.siteVisits(), e.bookings(),
                e.bookingValuePaise(), e.collectionsPaise(), e.conversionRate(),
                e.avgResponseTimeHours(), e.trendSparkline(), e.trendDirection()));
        }
        return new TeamPerformanceResponse(withRank, rankBy != null ? rankBy : "Bookings",
            "This Month", Instant.now());
    }

    // ── Projects at a glance ───────────────────────────────────────────────────────

    public ProjectsAtGlanceResponse projectsAtGlance() {
        UUID tenantId = TenantContextHolder.getTenantId();
        List<Object[]> projectRows = queryProjects(tenantId);
        List<ProjectGlanceItem> items = new ArrayList<>();

        for (Object[] row : projectRows) {
            UUID projectId = toUuid(row[0]);
            String name    = row[1] != null ? row[1].toString() : "";
            String status  = row[2] != null ? row[2].toString() : "planning";
            long total     = countUnitsByProject(tenantId, projectId);
            long available = countUnitsByProjectAndStatus(tenantId, projectId, "available");
            long sold      = total - available;
            BigDecimal soldPct = pct(sold, Math.max(total, 1));
            long demand    = countLeadsForProject(tenantId, projectId);

            items.add(new ProjectGlanceItem(projectId.toString(), name, status,
                (int) total, (int) available, soldPct, 0L, 0L, 0L, demand, BigDecimal.ZERO,
                soldPct.compareTo(BigDecimal.valueOf(80)) >= 0 ? "LOW" :
                soldPct.compareTo(BigDecimal.valueOf(50)) >= 0 ? "MEDIUM" : "HIGH"));
        }
        return new ProjectsAtGlanceResponse(items, Instant.now());
    }

    // ── Revenue leakage ────────────────────────────────────────────────────────────

    public RevenueLeakageResponse revenueLeakage() {
        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate today = LocalDate.now(IST);
        Instant threeDaysAgo = today.minusDays(3).atStartOfDay(IST).toInstant();
        Instant sevenDaysAgo = today.minusDays(7).atStartOfDay(IST).toInstant();

        long untouchedHot   = countUntouchedHotLeads(tenantId, threeDaysAgo);
        long overdueTasks   = countOverdueTasksByTenant(tenantId);
        long visitsNoAction = countVisitsWithoutNextAction(tenantId, sevenDaysAgo);
        long overduePayments = countOverdueDemands(tenantId);

        List<LeakageItem> items = new ArrayList<>();
        if (untouchedHot > 0) items.add(new LeakageItem("untouched_hot", "HOT_LEADS",
            "Untouched hot leads (3+ days)", untouchedHot, 0L, "/leads?temperature=HOT&filter=untouched"));
        if (overdueTasks > 0) items.add(new LeakageItem("overdue_tasks", "FOLLOW_UPS",
            "Overdue follow-up tasks", overdueTasks, 0L, "/tasks?filter=overdue"));
        if (visitsNoAction > 0) items.add(new LeakageItem("visits_no_action", "SITE_VISITS",
            "Site visits without next action (7d)", visitsNoAction, 0L, "/visits?filter=no_action"));
        if (overduePayments > 0) items.add(new LeakageItem("overdue_payments", "PAYMENTS",
            "Overdue payment demands", overduePayments, 0L, "/reports?filter=overdue_demands"));

        return new RevenueLeakageResponse(items, untouchedHot + overdueTasks + visitsNoAction,
            0L, 0L, Instant.now());
    }

    // ── Collection aging ────────────────────────────────────────────────────────────

    public CollectionAgingResponse collectionAging() {
        UUID tenantId = TenantContextHolder.getTenantId();
        long b0   = overdueBucket(tenantId, 0, 30);
        long b31  = overdueBucket(tenantId, 31, 60);
        long b61  = overdueBucket(tenantId, 61, 90);
        long b90p = overdueBucket(tenantId, 91, 99999);
        long total = Math.max(b0 + b31 + b61 + b90p, 1);

        List<AgingBucket> buckets = List.of(
            new AgingBucket("0–30 days",  b0,   0, pct(b0, total),  "LOW",      "/reports?aging=0_30"),
            new AgingBucket("31–60 days", b31,  0, pct(b31, total), "MEDIUM",   "/reports?aging=31_60"),
            new AgingBucket("61–90 days", b61,  0, pct(b61, total), "HIGH",     "/reports?aging=61_90"),
            new AgingBucket("90+ days",   b90p, 0, pct(b90p, total),"CRITICAL", "/reports?aging=90plus")
        );
        return new CollectionAgingResponse(buckets, b0 + b31 + b61 + b90p, 0, Instant.now());
    }

    // ── Roleplay performance ───────────────────────────────────────────────────────

    public RoleplayPerformanceResponse roleplayPerformance() {
        UUID tenantId = TenantContextHolder.getTenantId();
        int totalSessions = (int) roleplaySessionRepository
            .countByTenantIdAndStatusAndDeletedAtIsNull(tenantId, RolePlayStatus.COMPLETED);

        List<RoleplayEmployeeStat> allStats = new ArrayList<>();
        BigDecimal avgScore = BigDecimal.ZERO;
        Long avgDurationSeconds = null;
        BigDecimal scoreChange = null;

        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery("""
                SELECT s.employee_id,
                       COUNT(s.id)::int               AS sessions,
                       AVG(e.overall_score)            AS avg_score,
                       AVG(EXTRACT(EPOCH FROM (s.completed_at - s.started_at))) AS avg_secs
                FROM roleplay_sessions s
                LEFT JOIN roleplay_evaluations e ON e.session_id = s.id AND e.overall_score IS NOT NULL
                WHERE s.tenant_id = :t
                  AND s.deleted_at IS NULL
                  AND s.status = 'COMPLETED'
                  AND s.employee_id IS NOT NULL
                GROUP BY s.employee_id
            """)
            .setParameter("t", tenantId)
            .getResultList();

            double totalScoreSum = 0; int scoreCount = 0; long totalDurSum = 0; int durCount = 0;
            for (Object[] r : rows) {
                UUID uid = (UUID) r[0];
                int sessCount = ((Number)r[1]).intValue();
                BigDecimal score = r[2] != null ? BigDecimal.valueOf(((Number)r[2]).doubleValue()).setScale(1, RoundingMode.HALF_UP) : null;
                if (score != null) { totalScoreSum += score.doubleValue(); scoreCount++; }
                if (r[3] != null) { totalDurSum += ((Number)r[3]).longValue(); durCount++; }
                String userName = "";
                try {
                    var user = userRepository.findById(uid);
                    if (user.isPresent()) userName = user.get().getFullName();
                } catch (Exception ignored) {}
                double scoreD = score != null ? score.doubleValue() : 0;
                String band = scoreD >= 90 ? "EXCELLENT" : scoreD >= 80 ? "VERY_GOOD" : scoreD >= 70 ? "GOOD" : scoreD >= 60 ? "DEVELOPING" : "NEEDS_IMPROVEMENT";
                boolean needs = scoreD < 70 || score == null;
                allStats.add(new RoleplayEmployeeStat(uid.toString(), userName, sessCount,
                    score != null ? score : BigDecimal.ZERO, band, needs));
            }
            if (scoreCount > 0) avgScore = BigDecimal.valueOf(totalScoreSum / scoreCount).setScale(1, RoundingMode.HALF_UP);
            if (durCount > 0) avgDurationSeconds = totalDurSum / durCount;
        } catch (Exception ignored) {}

        // Score trend: avg score per day for last 30 days
        List<ScoreTrendPoint> scoreTrend = new ArrayList<>();
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> trendRows = em.createNativeQuery("""
                SELECT DATE(s.completed_at AT TIME ZONE 'Asia/Kolkata') AS d,
                       AVG(e.overall_score) AS avg_score,
                       COUNT(s.id)::int AS cnt
                FROM roleplay_sessions s
                LEFT JOIN roleplay_evaluations e ON e.session_id = s.id
                WHERE s.tenant_id = :t AND s.deleted_at IS NULL AND s.status = 'COMPLETED'
                  AND s.completed_at >= NOW() - INTERVAL '30 days'
                GROUP BY d ORDER BY d ASC
            """)
            .setParameter("t", tenantId)
            .getResultList();
            for (Object[] r : trendRows) {
                BigDecimal s = r[1] != null ? BigDecimal.valueOf(((Number)r[1]).doubleValue()).setScale(1, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                scoreTrend.add(new ScoreTrendPoint(r[0].toString(), s, ((Number)r[2]).intValue()));
            }
            // Score change: last week vs previous week
            if (scoreTrend.size() >= 2) {
                BigDecimal last = scoreTrend.get(scoreTrend.size() - 1).averageScore();
                BigDecimal prev = scoreTrend.get(scoreTrend.size() - 2).averageScore();
                scoreChange = last.subtract(prev);
            }
        } catch (Exception ignored) {}

        // Language performance
        List<LanguagePerformanceItem> languagePerformance = new ArrayList<>();
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> langRows = em.createNativeQuery("""
                SELECT s.language_code, COUNT(s.id)::int, AVG(e.overall_score)
                FROM roleplay_sessions s
                LEFT JOIN roleplay_evaluations e ON e.session_id = s.id
                WHERE s.tenant_id = :t AND s.deleted_at IS NULL AND s.status = 'COMPLETED'
                GROUP BY s.language_code
                ORDER BY COUNT(s.id) DESC
            """)
            .setParameter("t", tenantId)
            .getResultList();
            for (Object[] r : langRows) {
                String lang = r[0] != null ? r[0].toString() : "unknown";
                int cnt = ((Number)r[1]).intValue();
                BigDecimal s = r[2] != null ? BigDecimal.valueOf(((Number)r[2]).doubleValue()).setScale(1, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                languagePerformance.add(new LanguagePerformanceItem(lang, cnt, s));
            }
        } catch (Exception ignored) {}

        // Total sessions including all statuses for completion rate
        int totalAssigned = 0;
        try {
            totalAssigned = roleplaySessionRepository.countByTenantIdAndDeletedAtIsNull(tenantId);
        } catch (Exception ignored) {}
        BigDecimal completionRate = totalAssigned > 0
            ? BigDecimal.valueOf(totalSessions * 100.0 / totalAssigned).setScale(1, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;

        int employeesTrained = (int) allStats.stream().filter(s -> s.sessionsCompleted() > 0).count();
        int needsCoaching = (int) allStats.stream().filter(RoleplayEmployeeStat::needsCoaching).count();
        List<RoleplayEmployeeStat> top5 = allStats.stream()
            .sorted((a, b) -> b.avgScore().compareTo(a.avgScore()))
            .limit(5).collect(java.util.stream.Collectors.toList());
        List<RoleplayEmployeeStat> coachingList = allStats.stream()
            .filter(RoleplayEmployeeStat::needsCoaching)
            .sorted((a, b) -> a.avgScore().compareTo(b.avgScore()))
            .limit(10).collect(java.util.stream.Collectors.toList());

        return new RoleplayPerformanceResponse(totalSessions, avgScore, employeesTrained, needsCoaching,
            completionRate, avgDurationSeconds, null, null, scoreChange,
            List.of(), top5, coachingList, scoreTrend, languagePerformance, Instant.now().toString());
    }

    // ── Project performance ────────────────────────────────────────────────────────

    public ProjectPerformanceResponse projectPerformance() {
        UUID tenantId = TenantContextHolder.getTenantId();
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"));
        Instant monthStart = now.withDayOfMonth(1).truncatedTo(java.time.temporal.ChronoUnit.DAYS).toInstant();
        Instant prevMonthStart = now.minusMonths(1).withDayOfMonth(1).truncatedTo(java.time.temporal.ChronoUnit.DAYS).toInstant();
        List<ProjectPerformanceItem> items = new ArrayList<>();
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery("""
                SELECT p.id::text, p.name, p.city,
                       ''::text AS locality,
                       COALESCE(SUM(pr.amount) FILTER (WHERE pr.created_at >= :ms), 0) AS booking_val,
                       COALESCE(SUM(pr.amount) FILTER (WHERE pr.created_at >= :ms), 0) AS collections,
                       COALESCE(COUNT(DISTINCT l.id) FILTER (WHERE l.deleted_at IS NULL AND l.current_stage NOT IN ('lost','junk')), 0) AS pipeline,
                       COALESCE(COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'BOOKED'), 0) AS booked_units,
                       COALESCE(COUNT(DISTINCT u.id), 0) AS total_units,
                       COALESCE(SUM(pr.amount) FILTER (WHERE pr.created_at >= :pms AND pr.created_at < :ms), 0) AS prev_booking_val
                FROM projects p
                LEFT JOIN units u ON u.project_id = p.id AND u.deleted_at IS NULL
                LEFT JOIN leads l ON l.project_id = p.id AND l.deleted_at IS NULL
                LEFT JOIN bookings bk ON bk.project_id = p.id AND bk.deleted_at IS NULL
                LEFT JOIN payment_receipts pr ON pr.booking_id = bk.id AND pr.is_reversed = false
                WHERE p.tenant_id = :t AND p.deleted_at IS NULL AND p.status NOT IN ('CANCELLED','ARCHIVED')
                GROUP BY p.id, p.name, p.city
                ORDER BY booking_val DESC
                LIMIT 10
            """)
            .setParameter("t", tenantId)
            .setParameter("ms", monthStart)
            .setParameter("pms", prevMonthStart)
            .getResultList();

            for (Object[] r : rows) {
                long bookVal = ((Number)r[4]).longValue();
                long colls   = ((Number)r[5]).longValue();
                long pipeline = ((Number)r[6]).longValue();
                int bookedUnits = ((Number)r[7]).intValue();
                int totalUnits  = ((Number)r[8]).intValue();
                long prevBookVal = ((Number)r[9]).longValue();
                BigDecimal soldPct = totalUnits > 0
                    ? BigDecimal.valueOf(bookedUnits * 100.0 / totalUnits).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
                BigDecimal convRate = pipeline > 0
                    ? BigDecimal.valueOf(bookedUnits * 100.0 / pipeline).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
                BigDecimal collRate = bookVal > 0
                    ? BigDecimal.valueOf(colls * 100.0 / bookVal).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
                BigDecimal trend = prevBookVal > 0
                    ? BigDecimal.valueOf((bookVal - prevBookVal) * 100.0 / prevBookVal).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
                String risk = soldPct.doubleValue() >= 80 ? "LOW" : soldPct.doubleValue() >= 50 ? "MEDIUM" : "HIGH";
                items.add(new ProjectPerformanceItem(
                    r[0].toString(), r[1] != null ? r[1].toString() : "",
                    r[2] != null ? r[2].toString() : "", r[3] != null ? r[3].toString() : "",
                    bookVal, colls, pipeline, bookedUnits, convRate, collRate,
                    totalUnits, bookedUnits, soldPct, prevBookVal, trend, risk
                ));
            }
        } catch (Exception ignored) {}

        return new ProjectPerformanceResponse(items, "This Month", Instant.now().toString());
    }

    // ── Native query helpers ────────────────────────────────────────────────────────

    private long countHotLeads(UUID tenantId, Instant from, Instant to) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM leads WHERE tenant_id = :t AND temperature = 'HOT'" +
                " AND deleted_at IS NULL AND created_at >= :f AND created_at < :e")
                .setParameter("t", tenantId).setParameter("f", from).setParameter("e", to)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countBookings(UUID tenantId, Instant from, Instant to) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM leads WHERE tenant_id = :t AND current_stage = 'booked'" +
                " AND deleted_at IS NULL AND updated_at >= :f AND updated_at < :e")
                .setParameter("t", tenantId).setParameter("f", from).setParameter("e", to)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countBookingsByUser(UUID tenantId, UUID userId, Instant from, Instant to) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM lead_stage_history" +
                " WHERE tenant_id = :t AND to_stage = 'booked'" +
                " AND moved_by_user_id = :u AND moved_at >= :f AND moved_at < :e")
                .setParameter("t", tenantId).setParameter("u", userId)
                .setParameter("f", from).setParameter("e", to)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countLeadsAssignedToUser(UUID tenantId, UUID userId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM leads WHERE tenant_id = :t AND assigned_to_user_id = :u" +
                " AND deleted_at IS NULL")
                .setParameter("t", tenantId).setParameter("u", userId)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long sumReceiptsInRange(UUID tenantId, Instant from, Instant to) {
        try {
            Object r = em.createNativeQuery(
                "SELECT COALESCE(SUM(amount), 0) FROM payment_receipts" +
                " WHERE tenant_id = :t AND payment_date >= :f AND payment_date < :e AND is_reversed = false")
                .setParameter("t", tenantId)
                .setParameter("f", Date.valueOf(from.atZone(IST).toLocalDate()))
                .setParameter("e", Date.valueOf(to.atZone(IST).toLocalDate()))
                .getSingleResult();
            return r != null ? ((Number) r).longValue() : 0L;
        } catch (Exception e) { return 0L; }
    }

    private long sumDemandsInRange(UUID tenantId, Instant from, Instant to) {
        try {
            Object r = em.createNativeQuery(
                "SELECT COALESCE(SUM(total_payable), 0) FROM payment_demands" +
                " WHERE tenant_id = :t AND due_date >= :f AND due_date < :e")
                .setParameter("t", tenantId)
                .setParameter("f", Date.valueOf(from.atZone(IST).toLocalDate()))
                .setParameter("e", Date.valueOf(to.atZone(IST).toLocalDate()))
                .getSingleResult();
            return r != null ? ((Number) r).longValue() : 0L;
        } catch (Exception e) { return 0L; }
    }

    private long sumOutstanding(UUID tenantId) {
        try {
            Object r = em.createNativeQuery(
                "SELECT COALESCE(SUM(balance_outstanding), 0) FROM payment_demands" +
                " WHERE tenant_id = :t AND status IN ('sent','pending','partially_paid','overdue')")
                .setParameter("t", tenantId).getSingleResult();
            return r != null ? ((Number) r).longValue() : 0L;
        } catch (Exception e) { return 0L; }
    }

    private long sumOverdueDemands(UUID tenantId) {
        try {
            Object r = em.createNativeQuery(
                "SELECT COALESCE(SUM(balance_outstanding), 0) FROM payment_demands" +
                " WHERE tenant_id = :t AND status = 'overdue'")
                .setParameter("t", tenantId).getSingleResult();
            return r != null ? ((Number) r).longValue() : 0L;
        } catch (Exception e) { return 0L; }
    }

    private long overdueBucket(UUID tenantId, int minDays, int maxDays) {
        try {
            Object r = em.createNativeQuery(
                "SELECT COALESCE(SUM(balance_outstanding), 0) FROM payment_demands" +
                " WHERE tenant_id = :t AND status = 'overdue'" +
                " AND (CURRENT_DATE - due_date) >= :min AND (CURRENT_DATE - due_date) <= :max")
                .setParameter("t", tenantId).setParameter("min", minDays).setParameter("max", maxDays)
                .getSingleResult();
            return r != null ? ((Number) r).longValue() : 0L;
        } catch (Exception e) { return 0L; }
    }

    private long countUntouchedHotLeads(UUID tenantId, Instant since) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(DISTINCT l.id) FROM leads l" +
                " WHERE l.tenant_id = :t AND l.temperature = 'HOT' AND l.deleted_at IS NULL" +
                " AND l.current_stage NOT IN ('booked','lost','junk')" +
                " AND NOT EXISTS (SELECT 1 FROM tasks t2 WHERE t2.lead_id = l.id" +
                "   AND t2.completed_at >= :s AND t2.deleted_at IS NULL)")
                .setParameter("t", tenantId).setParameter("s", since)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countOverdueTasksByTenant(UUID tenantId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM tasks WHERE tenant_id = :t AND deleted_at IS NULL" +
                " AND status NOT IN ('completed','cancelled') AND due_by < now()")
                .setParameter("t", tenantId).getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countVisitsWithoutNextAction(UUID tenantId, Instant since) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM site_visits WHERE tenant_id = :t AND deleted_at IS NULL" +
                " AND completed_at >= :s" +
                " AND (next_action IS NULL OR next_action_date IS NULL)")
                .setParameter("t", tenantId).setParameter("s", since)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countOverdueDemands(UUID tenantId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM payment_demands WHERE tenant_id = :t AND status = 'overdue'")
                .setParameter("t", tenantId).getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countProjectsByTenant(UUID tenantId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM projects WHERE tenant_id = :t AND archived_at IS NULL")
                .setParameter("t", tenantId).getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countLeadsForProject(UUID tenantId, UUID projectId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM leads WHERE tenant_id = :t AND project_id = :p" +
                " AND deleted_at IS NULL AND current_stage NOT IN ('lost','junk')")
                .setParameter("t", tenantId).setParameter("p", projectId)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countUnitsByProject(UUID tenantId, UUID projectId) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM units WHERE tenant_id = :t AND project_id = :p AND deleted_at IS NULL")
                .setParameter("t", tenantId).setParameter("p", projectId)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    private long countUnitsByProjectAndStatus(UUID tenantId, UUID projectId, String status) {
        try {
            return ((Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM units WHERE tenant_id = :t AND project_id = :p" +
                " AND deleted_at IS NULL AND status = :s")
                .setParameter("t", tenantId).setParameter("p", projectId).setParameter("s", status)
                .getSingleResult()).longValue();
        } catch (Exception e) { return 0L; }
    }

    @SuppressWarnings("unchecked")
    private List<Object[]> queryProjects(UUID tenantId) {
        try {
            return em.createNativeQuery(
                "SELECT id, name, status FROM projects" +
                " WHERE tenant_id = :t AND archived_at IS NULL ORDER BY name")
                .setParameter("t", tenantId).getResultList();
        } catch (Exception e) { return List.of(); }
    }

    @SuppressWarnings("unchecked")
    private List<OhlcPoint> queryOhlcSeries(UUID tenantId, LocalDate from, LocalDate to) {
        try {
            List<Object[]> rows = em.createNativeQuery(
                "SELECT date, open_count, high_count, low_count, close_count, volume" +
                " FROM pipeline_daily_ohlc WHERE tenant_id = :t AND project_id IS NULL" +
                " AND date >= :f AND date <= :e ORDER BY date")
                .setParameter("t", tenantId)
                .setParameter("f", Date.valueOf(from)).setParameter("e", Date.valueOf(to))
                .getResultList();
            return rows.stream().map(r -> new OhlcPoint(r[0].toString(),
                ((Number) r[1]).longValue(), ((Number) r[2]).longValue(),
                ((Number) r[3]).longValue(), ((Number) r[4]).longValue(),
                ((Number) r[5]).longValue())).collect(Collectors.toList());
        } catch (Exception e) { return List.of(); }
    }

    private List<OhlcPoint> buildOhlcFromTrend(List<SeriesPoint> trend) {
        return trend.stream().map(p ->
            new OhlcPoint(p.date(), p.value(), p.value(), p.value(), p.value(), 0))
            .collect(Collectors.toList());
    }

    private List<ForecastPoint> buildSimpleForecast(List<SeriesPoint> trend) {
        if (trend.size() < 7) return List.of();
        double avg7 = trend.subList(Math.max(0, trend.size() - 7), trend.size())
            .stream().mapToLong(SeriesPoint::value).average().orElse(0);
        List<ForecastPoint> pts = new ArrayList<>();
        for (SeriesPoint p : trend)
            pts.add(new ForecastPoint(p.date(), p.value(), null, null, null, null, null, null));
        LocalDate last = LocalDate.parse(trend.get(trend.size() - 1).date());
        for (int i = 1; i <= 14; i++) {
            long fc = Math.round(avg7 * (1 + i * 0.01));
            pts.add(new ForecastPoint(last.plusDays(i).toString(), null, fc,
                Math.round(fc * 0.85), Math.round(fc * 1.15),
                Math.round(fc * 1.25), Math.round(fc * 0.75), null));
        }
        return pts;
    }

    // ── Scalar helpers ─────────────────────────────────────────────────────────────

    private BigDecimal[] collectionRates(UUID tenantId, Instant currStart, Instant prevStart, Instant prevEnd) {
        Instant now = Instant.now();
        return new BigDecimal[]{
            rate(sumReceiptsInRange(tenantId, currStart, now), Math.max(sumDemandsInRange(tenantId, currStart, now), 1)),
            rate(sumReceiptsInRange(tenantId, prevStart, prevEnd), Math.max(sumDemandsInRange(tenantId, prevStart, prevEnd), 1))
        };
    }

    private static long stageCount(List<Object[]> stageCounts, LeadStage stage) {
        return stageCounts.stream().filter(r -> stage.equals(r[0]))
            .mapToLong(r -> (Long) r[1]).findFirst().orElse(0L);
    }

    private static BigDecimal pct(long value, long total) {
        if (total == 0) return BigDecimal.ZERO;
        return BigDecimal.valueOf(value * 100.0 / total).setScale(1, RoundingMode.HALF_UP);
    }

    private static BigDecimal rate(long num, long den) {
        return pct(num, den);
    }

    private static BigDecimal changePct(long current, long previous) {
        if (previous == 0) return BigDecimal.ZERO;
        return BigDecimal.valueOf((current - previous) * 100.0 / previous).setScale(1, RoundingMode.HALF_UP);
    }

    private static String changeDir(long current, long previous) {
        if (previous == 0 || current == previous) return "NEUTRAL";
        return current > previous ? "UP" : "DOWN";
    }

    private static String changeDirBD(BigDecimal current, BigDecimal previous) {
        int cmp = current.compareTo(previous);
        return cmp > 0 ? "UP" : cmp < 0 ? "DOWN" : "NEUTRAL";
    }

    private static String formatCrore(long paise) {
        if (paise == 0) return "₹0";
        double crore = paise / 100.0 / 10_000_000.0;
        if (crore >= 1) return String.format("₹%.2f Cr", crore);
        double lakh = paise / 100.0 / 100_000.0;
        if (lakh >= 1) return String.format("₹%.1f L", lakh);
        return String.format("₹%.0f", paise / 100.0);
    }

    private static UUID toUuid(Object val) {
        if (val instanceof UUID u) return u;
        return UUID.fromString(val.toString());
    }

    private TickerCard buildTicker(String id, String label, String value,
            long current, long previous, String compLabel) {
        return new TickerCard(id, label, value, changePct(current, previous),
            changeDir(current, previous), compLabel, List.of(), Instant.now());
    }

    private TickerCard buildTickerBD(String id, String label, String value,
            BigDecimal current, BigDecimal previous, String compLabel) {
        BigDecimal diff = current.subtract(previous);
        BigDecimal pctChange = previous.compareTo(BigDecimal.ZERO) == 0 ? BigDecimal.ZERO
            : diff.divide(previous, 4, RoundingMode.HALF_UP)
                  .multiply(BigDecimal.valueOf(100)).setScale(1, RoundingMode.HALF_UP);
        return new TickerCard(id, label, value, pctChange,
            changeDirBD(current, previous), compLabel, List.of(), Instant.now());
    }

    private KpiCard buildKpiCard(String id, String label, String value, String prevValue,
            BigDecimal trend, String drillDown, String hint) {
        String dir = trend.compareTo(BigDecimal.ZERO) > 0 ? "UP" :
            trend.compareTo(BigDecimal.ZERO) < 0 ? "DOWN" : "NEUTRAL";
        return new KpiCard(id, label, value, prevValue, trend, dir, List.of(), drillDown, hint);
    }
}
