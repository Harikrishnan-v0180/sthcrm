package in.thebotcompany.p2crm.dashboard.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * All DTOs for the intelligence dashboard endpoints.
 * Each is a Java record to keep the contract explicit and immutable.
 */
public final class IntelligenceDashboardDto {

    private IntelligenceDashboardDto() {}

    // ── Tickers ────────────────────────────────────────────────────────────────

    public record TickerCard(
        String id,
        String label,
        String value,
        BigDecimal changePercent,
        String changeDirection,   // UP | DOWN | NEUTRAL
        String comparisonLabel,   // "vs previous 30 days"
        List<Long> sparkline,     // last N data points (raw counts or paise)
        Instant computedAt
    ) {}

    public record TickersResponse(
        TickerCard hotLeads,
        TickerCard bookingVelocity,
        TickerCard collectionRate,
        TickerCard conversionTrend,
        TickerCard siteVisitRate,
        TickerCard revenueMomentum,
        Instant computedAt
    ) {}

    // ── KPIs ───────────────────────────────────────────────────────────────────

    public record KpiCard(
        String id,
        String label,
        String value,
        String previousValue,
        BigDecimal trendPercent,
        String trendDirection,
        List<Long> sparkline,
        String drillDownPath,
        String hint
    ) {}

    public record KpisResponse(
        KpiCard pipelineTotal,
        KpiCard visitsToday,
        KpiCard bookingsThisMonth,
        KpiCard teamConversion,
        KpiCard collectionsThisMonth,
        KpiCard outstandingAmount,
        KpiCard newLeads,
        KpiCard activeProjects,
        Instant computedAt
    ) {}

    // ── Revenue / Pipeline series (main chart) ─────────────────────────────────

    public record SeriesPoint(
        String date,           // ISO-8601 date
        long value,            // in paise or count
        Long previousValue,
        Long movingAvg,
        Long target,
        String eventLabel      // optional event marker
    ) {}

    public record OhlcPoint(
        String date,
        long open,
        long high,
        long low,
        long close,
        long volume
    ) {}

    public record ForecastPoint(
        String date,
        Long actual,           // null for future dates
        Long forecast,
        Long confidenceLow,
        Long confidenceHigh,
        Long bestCase,
        Long riskCase,
        Long target
    ) {}

    public record RevenuePipelineSeriesResponse(
        String metric,
        String period,
        List<SeriesPoint>  trendSeries,
        List<OhlcPoint>    ohlcSeries,
        List<ForecastPoint> forecastSeries,
        long currentTotal,
        long previousTotal,
        BigDecimal changePercent,
        Instant computedAt
    ) {}

    // ── Pipeline funnel ────────────────────────────────────────────────────────

    public record FunnelStageDetail(
        String stage,
        String displayName,
        long count,
        BigDecimal percentOfInitial,
        BigDecimal dropOffFromPrevious,
        Double avgDaysInStage,
        long pipelineValuePaise,
        String color,
        String drillDownPath
    ) {}

    public record FunnelResponse(
        List<FunnelStageDetail> stages,
        long totalLeads,
        Instant computedAt
    ) {}

    // ── Booking conversion (donut) ─────────────────────────────────────────────

    public record BookingConversionResponse(
        long converted,
        long inNegotiation,
        long qualified,
        long lost,
        long totalOpportunities,
        BigDecimal conversionRate,
        BigDecimal previousConversionRate,
        BigDecimal pointChange,
        String period,
        Instant computedAt
    ) {}

    // ── Collections progress ───────────────────────────────────────────────────

    public record CollectionsProgressResponse(
        long targetAmountPaise,
        long collectedAmountPaise,
        long remainingAmountPaise,
        BigDecimal collectionPercent,
        long overdueAmountPaise,
        long expectedThisMonthPaise,
        String period,
        Instant computedAt
    ) {}

    // ── Pipeline by stage (horizontal bar) ────────────────────────────────────

    public record PipelineStageBar(
        String stage,
        String displayName,
        long leadCount,
        long pipelineValuePaise,
        long weightedValuePaise,
        String color
    ) {}

    public record PipelineByStageResponse(
        List<PipelineStageBar> stages,
        long totalLeads,
        long totalValuePaise,
        Instant computedAt
    ) {}

    // ── Site-visit trend ───────────────────────────────────────────────────────

    // ── Enhanced Site Visit ────────────────────────────────────────────
    public record SiteVisitPoint(
        String date,
        int scheduled,
        int completed,
        int noShow,
        int rescheduled,
        int convertedToBooking
    ) {}

    public record SiteVisitTrendResponse(
        List<SiteVisitPoint> series,
        int totalScheduled,
        int totalCompleted,
        int totalNoShow,
        int totalRescheduled,
        int totalConverted,
        BigDecimal completionRate,
        BigDecimal conversionRate,
        String period,
        String computedAt
    ) {}

    // ── Project Performance ────────────────────────────────────────────
    public record ProjectPerformanceItem(
        String projectId,
        String projectName,
        String city,
        String locality,
        long bookingValuePaise,
        long collectionsPaise,
        long pipelineValuePaise,
        int bookingsCount,
        BigDecimal conversionRate,
        BigDecimal collectionRate,
        int totalInventory,
        int soldUnits,
        BigDecimal soldPercent,
        long previousBookingValuePaise,
        BigDecimal bookingValueTrend,
        String riskStatus
    ) {}

    public record ProjectPerformanceResponse(
        List<ProjectPerformanceItem> projects,
        String period,
        String computedAt
    ) {}

    // ── Collection aging ──────────────────────────────────────────────────────

    public record AgingBucket(
        String label,          // "0-30 days"
        long amountPaise,
        int customerCount,
        BigDecimal percentage,
        String riskStatus,     // LOW | MEDIUM | HIGH | CRITICAL
        String drillDownPath
    ) {}

    public record CollectionAgingResponse(
        List<AgingBucket> buckets,
        long totalOverduePaise,
        int totalOverdueCount,
        Instant computedAt
    ) {}

    // ── Team performance / executive ranking ──────────────────────────────────

    public record ExecutiveRankItem(
        int rank,
        String userId,
        String name,
        String avatarUrl,
        long leadsAssigned,
        long followUpsCompleted,
        long siteVisits,
        long bookings,
        long bookingValuePaise,
        long collectionsPaise,
        BigDecimal conversionRate,
        Double avgResponseTimeHours,
        List<Long> trendSparkline,
        String trendDirection
    ) {}

    public record TeamPerformanceResponse(
        List<ExecutiveRankItem> executives,
        String rankingBy,
        String period,
        Instant computedAt
    ) {}

    // ── Projects at a glance ──────────────────────────────────────────────────

    public record ProjectGlanceItem(
        String projectId,
        String name,
        String status,
        int totalInventory,
        int availableUnits,
        BigDecimal soldPercent,
        long bookingValuePaise,
        long collectionsPaise,
        long outstandingPaise,
        long leadDemand,
        BigDecimal conversionRate,
        String riskStatus
    ) {}

    public record ProjectsAtGlanceResponse(
        List<ProjectGlanceItem> projects,
        Instant computedAt
    ) {}

    // ── Revenue leakage ───────────────────────────────────────────────────────

    public record LeakageItem(
        String id,
        String category,
        String label,
        long count,
        long estimatedValuePaise,
        String drillDownPath
    ) {}

    public record RevenueLeakageResponse(
        List<LeakageItem> items,
        long totalLeakageLeads,
        long estimatedRecoverablePipelinePaise,
        long estimatedRecoverableRevenuePaise,
        Instant computedAt
    ) {}

    // ── Lead response heatmap ─────────────────────────────────────────────────

    public record LeadResponseHeatmapCell(
        int xIndex,
        int yIndex,
        double value,
        String displayValue,
        int sampleSize,
        String severity   // GOOD | NORMAL | WARNING | CRITICAL | NO_DATA
    ) {}

    public record LeadResponseHeatmapResponse(
        List<String> xAxis,
        List<String> yAxis,
        List<LeadResponseHeatmapCell> cells,
        String metric,
        String viewMode,
        double overallValue,
        String overallDisplayValue,
        int totalSampleSize,
        String dateFrom,
        String dateTo,
        String computedAt
    ) {}

    // ── Roleplay performance ──────────────────────────────────────────────────

    public record RoleplayEmployeeStat(
        String userId,
        String name,
        int sessionsCompleted,
        BigDecimal avgScore,
        String band,       // EXCELLENT | VERY_GOOD | GOOD | DEVELOPING | NEEDS_IMPROVEMENT
        boolean needsCoaching
    ) {}

    // ── Enhanced Roleplay ──────────────────────────────────────────────
    public record ScoreTrendPoint(String date, BigDecimal averageScore, int sessions) {}

    public record LanguagePerformanceItem(String language, int sessions, BigDecimal averageScore) {}

    public record RoleplayPerformanceResponse(
        int totalSessionsCompleted,
        BigDecimal avgScore,
        int employeesTrained,
        int employeesNeedingCoaching,
        BigDecimal completionRate,
        Long avgDurationSeconds,
        String strongestSkill,
        String weakestSkill,
        BigDecimal scoreChange,
        List<String> commonWeakSkills,
        List<RoleplayEmployeeStat> topPerformers,
        List<RoleplayEmployeeStat> needsCoachingList,
        List<ScoreTrendPoint> scoreTrend,
        List<LanguagePerformanceItem> languagePerformance,
        String computedAt
    ) {}

    // ── Dashboard snapshot (initial composite load) ───────────────────────────

    public record DashboardSnapshotResponse(
        TickersResponse tickers,
        KpisResponse kpis,
        FunnelResponse funnel,
        BookingConversionResponse bookingConversion,
        CollectionsProgressResponse collectionsProgress,
        RevenueLeakageResponse revenueLeakage,
        Instant computedAt
    ) {}
}
