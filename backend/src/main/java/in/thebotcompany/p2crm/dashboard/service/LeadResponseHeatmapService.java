package in.thebotcompany.p2crm.dashboard.service;

import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.LeadResponseHeatmapCell;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.LeadResponseHeatmapResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class LeadResponseHeatmapService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final int SLA_SECONDS = 1800; // 30 minutes default
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    private static final List<String> DAYS = List.of("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun");
    private static final List<String> HOURS;
    static {
        List<String> h = new ArrayList<>(24);
        for (int i = 0; i < 24; i++) h.add(String.format("%02d:00", i));
        HOURS = List.copyOf(h);
    }

    @PersistenceContext
    private EntityManager em;

    public LeadResponseHeatmapResponse heatmap(
            String metric, String viewMode,
            String dateFrom, String dateTo,
            UUID projectId, UUID teamId, UUID employeeId,
            String leadSource, UUID campaignId) {

        UUID tenantId = TenantContextHolder.getTenantId();
        LocalDate from = parseDateOrDefault(dateFrom, -30);
        LocalDate to = parseDateOrDefault(dateTo, 0);

        return switch (viewMode) {
            case "SOURCE_HOUR" -> sourceHour(tenantId, metric, from, to, projectId, teamId, employeeId, leadSource);
            case "TEAM_DAY"    -> teamDay(tenantId, metric, from, to, projectId, leadSource);
            case "EMPLOYEE_DAY"-> employeeDay(tenantId, metric, from, to, projectId, teamId, leadSource);
            case "PROJECT_DAY" -> projectDay(tenantId, metric, from, to, teamId, employeeId);
            default            -> dayHour(tenantId, metric, from, to, projectId, teamId, employeeId, leadSource);
        };
    }

    // ── DAY × HOUR ────────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse dayHour(
            UUID tenantId, String metric, LocalDate from, LocalDate to,
            UUID projectId, UUID teamId, UUID employeeId, String leadSource) {

        String sql = """
            SELECT f.created_day_of_week   AS y_idx,
                   f.created_hour          AS x_idx,
                   %s                      AS val,
                   COUNT(*)                AS cnt
            FROM lead_response_fact f
            WHERE f.tenant_id = :tid
              AND f.fact_date BETWEEN :from AND :to
              %s
            GROUP BY f.created_day_of_week, f.created_hour
            """.formatted(metricExpr(metric), filterClause(projectId, teamId, employeeId, leadSource, null));

        var query = em.createNativeQuery(sql)
                .setParameter("tid", tenantId)
                .setParameter("from", from)
                .setParameter("to", to);
        applyFilters(query, projectId, teamId, employeeId, leadSource, null);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();

        Map<Long, Map<Long, double[]>> grid = new LinkedHashMap<>();
        for (var row : rows) {
            long yIdx = toLong(row[0]) - 1;  // ISO 1-7 → 0-6
            long xIdx = toLong(row[1]);
            double val = toDouble(row[2]);
            long cnt = toLong(row[3]);
            grid.computeIfAbsent(yIdx, k -> new LinkedHashMap<>())
                .put(xIdx, new double[]{val, cnt});
        }

        return buildResponse(DAYS, HOURS, grid, metric, "DAY_HOUR", from, to);
    }

    // ── SOURCE × HOUR ─────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse sourceHour(
            UUID tenantId, String metric, LocalDate from, LocalDate to,
            UUID projectId, UUID teamId, UUID employeeId, String leadSource) {

        String sql = """
            SELECT COALESCE(f.lead_source, 'Unknown') AS y_label,
                   f.created_hour                      AS x_idx,
                   %s                                  AS val,
                   COUNT(*)                            AS cnt
            FROM lead_response_fact f
            WHERE f.tenant_id = :tid
              AND f.fact_date BETWEEN :from AND :to
              %s
            GROUP BY f.lead_source, f.created_hour
            ORDER BY y_label, x_idx
            """.formatted(metricExpr(metric), filterClause(projectId, teamId, employeeId, null, null));

        var query = em.createNativeQuery(sql)
                .setParameter("tid", tenantId)
                .setParameter("from", from)
                .setParameter("to", to);
        applyFilters(query, projectId, teamId, employeeId, null, null);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        return buildLabeledHeatmap(rows, 24, HOURS, metric, "SOURCE_HOUR", from, to, false);
    }

    // ── TEAM × DAY ────────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse teamDay(
            UUID tenantId, String metric, LocalDate from, LocalDate to,
            UUID projectId, String leadSource) {

        String sql = """
            SELECT COALESCE(t.name, 'Unassigned') AS y_label,
                   f.created_day_of_week           AS x_idx,
                   %s                              AS val,
                   COUNT(*)                        AS cnt
            FROM lead_response_fact f
            LEFT JOIN teams t ON t.id = f.team_id AND t.tenant_id = f.tenant_id
            WHERE f.tenant_id = :tid
              AND f.fact_date BETWEEN :from AND :to
              %s
            GROUP BY t.name, f.created_day_of_week
            ORDER BY y_label, x_idx
            """.formatted(metricExpr(metric), filterClause(projectId, null, null, leadSource, null));

        var query = em.createNativeQuery(sql)
                .setParameter("tid", tenantId)
                .setParameter("from", from)
                .setParameter("to", to);
        applyFilters(query, projectId, null, null, leadSource, null);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        return buildLabeledHeatmap(rows, 7, DAYS, metric, "TEAM_DAY", from, to, true);
    }

    // ── EMPLOYEE × DAY ────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse employeeDay(
            UUID tenantId, String metric, LocalDate from, LocalDate to,
            UUID projectId, UUID teamId, String leadSource) {

        String sql = """
            SELECT COALESCE(u.full_name, 'Unassigned') AS y_label,
                   f.created_day_of_week                AS x_idx,
                   %s                                                     AS val,
                   COUNT(*)                                               AS cnt
            FROM lead_response_fact f
            LEFT JOIN users u ON u.id = f.employee_id
            WHERE f.tenant_id = :tid
              AND f.fact_date BETWEEN :from AND :to
              %s
            GROUP BY u.full_name, f.created_day_of_week
            ORDER BY y_label, x_idx
            """.formatted(metricExpr(metric), filterClause(projectId, teamId, null, leadSource, null));

        var query = em.createNativeQuery(sql)
                .setParameter("tid", tenantId)
                .setParameter("from", from)
                .setParameter("to", to);
        applyFilters(query, projectId, teamId, null, leadSource, null);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        return buildLabeledHeatmap(rows, 7, DAYS, metric, "EMPLOYEE_DAY", from, to, true);
    }

    // ── PROJECT × DAY ─────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse projectDay(
            UUID tenantId, String metric, LocalDate from, LocalDate to,
            UUID teamId, UUID employeeId) {

        String sql = """
            SELECT COALESCE(p.name, 'Unknown') AS y_label,
                   f.created_day_of_week        AS x_idx,
                   %s                           AS val,
                   COUNT(*)                     AS cnt
            FROM lead_response_fact f
            LEFT JOIN projects p ON p.id = f.project_id AND p.tenant_id = f.tenant_id
            WHERE f.tenant_id = :tid
              AND f.fact_date BETWEEN :from AND :to
              %s
            GROUP BY p.name, f.created_day_of_week
            ORDER BY y_label, x_idx
            """.formatted(metricExpr(metric), filterClause(null, teamId, employeeId, null, null));

        var query = em.createNativeQuery(sql)
                .setParameter("tid", tenantId)
                .setParameter("from", from)
                .setParameter("to", to);
        applyFilters(query, null, teamId, employeeId, null, null);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        return buildLabeledHeatmap(rows, 7, DAYS, metric, "PROJECT_DAY", from, to, true);
    }

    // ── Build helpers ─────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse buildResponse(
            List<String> yAxis, List<String> xAxis,
            Map<Long, Map<Long, double[]>> grid,
            String metric, String viewMode, LocalDate from, LocalDate to) {

        List<LeadResponseHeatmapCell> cells = new ArrayList<>();
        double totalVal = 0;
        long totalCnt = 0;

        for (int y = 0; y < yAxis.size(); y++) {
            for (int x = 0; x < xAxis.size(); x++) {
                var colMap = grid.get((long) y);
                double[] data = colMap != null ? colMap.get((long) x) : null;
                if (data != null) {
                    double val = data[0];
                    long cnt = (long) data[1];
                    totalVal += val * cnt;
                    totalCnt += cnt;
                    cells.add(new LeadResponseHeatmapCell(x, y, val,
                            formatMetricValue(metric, val), (int) cnt,
                            severity(metric, val)));
                } else {
                    cells.add(new LeadResponseHeatmapCell(x, y, -1, "—", 0, "NO_DATA"));
                }
            }
        }

        double overall = totalCnt > 0 ? totalVal / totalCnt : 0;
        return new LeadResponseHeatmapResponse(xAxis, yAxis, cells, metric, viewMode,
                overall, formatMetricValue(metric, overall), (int) totalCnt,
                from.format(DATE_FMT), to.format(DATE_FMT),
                java.time.Instant.now().toString());
    }

    private LeadResponseHeatmapResponse buildLabeledHeatmap(
            List<Object[]> rows, int xCount, List<String> xLabels,
            String metric, String viewMode, LocalDate from, LocalDate to,
            boolean xIsDay) {

        // collect distinct y labels preserving order
        List<String> yAxis = new ArrayList<>();
        Map<String, Integer> yIndex = new LinkedHashMap<>();
        for (var row : rows) {
            String label = String.valueOf(row[0]).trim();
            if (!yIndex.containsKey(label)) {
                yIndex.put(label, yAxis.size());
                yAxis.add(label);
            }
        }

        Map<Long, Map<Long, double[]>> grid = new LinkedHashMap<>();
        for (var row : rows) {
            String label = String.valueOf(row[0]).trim();
            long xRaw = toLong(row[1]);
            long xIdx = xIsDay ? xRaw - 1 : xRaw; // ISO day 1-7 → 0-6
            long yIdx = yIndex.get(label);
            double val = toDouble(row[2]);
            long cnt = toLong(row[3]);
            grid.computeIfAbsent(yIdx, k -> new LinkedHashMap<>())
                .put(xIdx, new double[]{val, cnt});
        }

        return buildResponse(yAxis, xLabels.subList(0, xCount), grid, metric, viewMode, from, to);
    }

    // ── Metric SQL expressions ────────────────────────────────────────────────

    private String metricExpr(String metric) {
        return switch (metric) {
            case "FRT"                 -> "AVG(CASE WHEN first_response_seconds IS NOT NULL THEN first_response_seconds END)";
            case "AVG_RESPONSE_HOURS"  -> "AVG(CASE WHEN first_response_seconds IS NOT NULL THEN first_response_seconds / 3600.0 END)";
            case "CONTACT_RATE"        -> "100.0 * SUM(contacted::int) / NULLIF(COUNT(*), 0)";
            case "QUALIFICATION_RATE"  -> "100.0 * SUM(qualified::int) / NULLIF(SUM(contacted::int), 0)";
            case "SITE_VISIT_RATE"     -> "100.0 * SUM(site_visit_created::int) / NULLIF(SUM(qualified::int), 0)";
            case "BOOKING_CONVERSION"  -> "100.0 * SUM(booked::int) / NULLIF(COUNT(*), 0)";
            case "MISSED_SLA"          -> "100.0 * SUM(missed_sla::int) / NULLIF(COUNT(*), 0)";
            default                    -> "COUNT(*)"; // LEAD_VOLUME
        };
    }

    private String filterClause(UUID projectId, UUID teamId, UUID employeeId,
                                 String leadSource, UUID campaignId) {
        StringBuilder sb = new StringBuilder();
        if (projectId  != null) sb.append(" AND f.project_id = :projectId");
        if (teamId     != null) sb.append(" AND f.team_id = :teamId");
        if (employeeId != null) sb.append(" AND f.employee_id = :employeeId");
        if (leadSource != null) sb.append(" AND f.lead_source = :leadSource");
        if (campaignId != null) sb.append(" AND f.campaign_id = :campaignId");
        return sb.toString();
    }

    private void applyFilters(jakarta.persistence.Query query,
                               UUID projectId, UUID teamId, UUID employeeId,
                               String leadSource, UUID campaignId) {
        if (projectId  != null) query.setParameter("projectId",  projectId);
        if (teamId     != null) query.setParameter("teamId",     teamId);
        if (employeeId != null) query.setParameter("employeeId", employeeId);
        if (leadSource != null) query.setParameter("leadSource", leadSource);
        if (campaignId != null) query.setParameter("campaignId", campaignId);
    }

    // ── Severity thresholds ───────────────────────────────────────────────────

    private String severity(String metric, double val) {
        if (val < 0) return "NO_DATA";
        return switch (metric) {
            case "FRT" -> val < 1800 ? "GOOD" : val < 3600 ? "NORMAL" : val < 7200 ? "WARNING" : "CRITICAL";
            case "AVG_RESPONSE_HOURS" -> val < 0.5 ? "GOOD" : val < 1 ? "NORMAL" : val < 2 ? "WARNING" : "CRITICAL";
            case "CONTACT_RATE", "QUALIFICATION_RATE", "SITE_VISIT_RATE", "BOOKING_CONVERSION" ->
                    val >= 80 ? "GOOD" : val >= 60 ? "NORMAL" : val >= 40 ? "WARNING" : "CRITICAL";
            case "MISSED_SLA" ->
                    val <= 10 ? "GOOD" : val <= 25 ? "NORMAL" : val <= 50 ? "WARNING" : "CRITICAL";
            default -> "NORMAL"; // LEAD_VOLUME
        };
    }

    private String formatMetricValue(String metric, double val) {
        if (val < 0) return "—";
        return switch (metric) {
            case "FRT" -> {
                if (val < 60) yield String.format("%.0fs", val);
                if (val < 3600) yield String.format("%.0fm", val / 60);
                yield String.format("%.1fh", val / 3600);
            }
            case "AVG_RESPONSE_HOURS" -> String.format("%.2fh", val);
            case "LEAD_VOLUME"        -> String.format("%.0f", val);
            default                   -> String.format("%.1f%%", val);
        };
    }

    // ── Utils ─────────────────────────────────────────────────────────────────

    private LocalDate parseDateOrDefault(String s, int offsetDays) {
        if (s == null || s.isBlank()) return LocalDate.now(IST).plusDays(offsetDays);
        try { return LocalDate.parse(s, DATE_FMT); }
        catch (Exception e) { return LocalDate.now(IST).plusDays(offsetDays); }
    }

    private long toLong(Object o) {
        if (o == null) return 0L;
        if (o instanceof Number n) return n.longValue();
        return Long.parseLong(o.toString());
    }

    private double toDouble(Object o) {
        if (o == null) return -1.0;
        if (o instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(o.toString()); }
        catch (Exception e) { return -1.0; }
    }
}
