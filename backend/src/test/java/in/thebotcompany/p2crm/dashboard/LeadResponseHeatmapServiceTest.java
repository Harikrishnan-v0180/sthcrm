package in.thebotcompany.p2crm.dashboard;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.LeadResponseHeatmapCell;
import in.thebotcompany.p2crm.dashboard.dto.IntelligenceDashboardDto.LeadResponseHeatmapResponse;
import in.thebotcompany.p2crm.dashboard.service.LeadResponseHeatmapService;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Integration tests for LeadResponseHeatmapService.
 *
 * <p>Each test is @Transactional so inserts into lead_response_fact are rolled back after the
 * test, preventing cross-test contamination without requiring manual cleanup.
 *
 * <p>Uses two fixed tenant IDs to test tenant isolation; neither tenant has any seeded data in
 * the V22/V25 migrations, so the fact table starts empty for these tenants.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@Transactional
class LeadResponseHeatmapServiceTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

    // Use UUIDs outside any seeded tenant range to keep tests independent
    static final UUID TENANT_A = UUID.fromString("aa000000-0000-0000-0000-000000000001");
    static final UUID TENANT_B = UUID.fromString("bb000000-0000-0000-0000-000000000002");

    // A known Monday in June 2024 for deterministic day-of-week tests
    static final LocalDate FACT_DATE = LocalDate.of(2024, 6, 3); // ISO DOW = 1 (Monday)

    @Autowired
    private LeadResponseHeatmapService heatmapService;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void setTenant() {
        TenantContextHolder.setTenantId(TENANT_A);
    }

    @AfterEach
    void clearTenant() {
        TenantContextHolder.clear();
    }

    // ── Section 44 validation ──────────────────────────────────────────────────

    @Test
    void dayHourGridHasCorrectDimensionsWhenEmpty() {
        // No rows in fact table for TENANT_A — all cells should be NO_DATA
        var result = callHeatmap("FRT", "DAY_HOUR");

        assertThat(result.xAxis()).hasSize(24);
        assertThat(result.xAxis().get(0)).isEqualTo("00:00");
        assertThat(result.xAxis().get(23)).isEqualTo("23:00");

        assertThat(result.yAxis()).hasSize(7);
        assertThat(result.yAxis().get(0)).isEqualTo("Mon");
        assertThat(result.yAxis().get(6)).isEqualTo("Sun");

        assertThat(result.cells()).hasSize(7 * 24);
        assertThat(result.cells()).allMatch(c -> "NO_DATA".equals(c.severity()));
        assertThat(result.totalSampleSize()).isEqualTo(0);
        assertThat(result.metric()).isEqualTo("FRT");
        assertThat(result.viewMode()).isEqualTo("DAY_HOUR");
    }

    // ── FRT severity thresholds ────────────────────────────────────────────────

    @Test
    void frtSeverityThresholdsMatchSpec() {
        // Insert one lead per hour with known FRT values for Monday
        insertFact(1, 8,  900,  false); // 15 min  → GOOD     (< 1800 s)
        insertFact(1, 9,  2400, false); // 40 min  → NORMAL   (< 3600 s)
        insertFact(1, 10, 5000, false); // 83 min  → WARNING  (< 7200 s)
        insertFact(1, 11, 8000, false); // 133 min → CRITICAL (>= 7200 s)

        var result = callHeatmap("FRT", "DAY_HOUR");

        assertThat(cell(result, 8,  0).severity()).isEqualTo("GOOD");
        assertThat(cell(result, 9,  0).severity()).isEqualTo("NORMAL");
        assertThat(cell(result, 10, 0).severity()).isEqualTo("WARNING");
        assertThat(cell(result, 11, 0).severity()).isEqualTo("CRITICAL");
    }

    @Test
    void frtDisplayValueFormattedCorrectly() {
        insertFact(1, 8,  45,   false); // 45 s  → "45s"
        insertFact(1, 9,  900,  false); // 900 s → "15m"
        insertFact(1, 10, 7200, false); // 2 h   → "2.0h"

        var result = callHeatmap("FRT", "DAY_HOUR");

        assertThat(cell(result, 8,  0).displayValue()).isEqualTo("45s");
        assertThat(cell(result, 9,  0).displayValue()).isEqualTo("15m");
        assertThat(cell(result, 10, 0).displayValue()).isEqualTo("2.0h");
    }

    // ── SLA miss calculation ───────────────────────────────────────────────────

    @Test
    void missedSlaRateCalculatedCorrectly() {
        // Monday, hour 14: 2 missed SLA, 3 on time  → 40% miss rate → WARNING
        insertFactMissedSla(1, 14, true);
        insertFactMissedSla(1, 14, true);
        insertFactMissedSla(1, 14, false);
        insertFactMissedSla(1, 14, false);
        insertFactMissedSla(1, 14, false);

        var result = callHeatmap("MISSED_SLA", "DAY_HOUR");
        var c = cell(result, 14, 0);

        assertThat(c.value()).isCloseTo(40.0, within(0.01));
        assertThat(c.severity()).isEqualTo("WARNING"); // <= 50 but > 25
        assertThat(c.displayValue()).isEqualTo("40.0%");
        assertThat(c.sampleSize()).isEqualTo(5);
    }

    @Test
    void zeroMissedSlaIsGood() {
        insertFactMissedSla(1, 10, false);
        insertFactMissedSla(1, 10, false);

        var result = callHeatmap("MISSED_SLA", "DAY_HOUR");
        var c = cell(result, 10, 0);

        assertThat(c.value()).isCloseTo(0.0, within(0.01));
        assertThat(c.severity()).isEqualTo("GOOD");
    }

    @Test
    void fullMissedSlaIsCritical() {
        insertFactMissedSla(1, 15, true);
        insertFactMissedSla(1, 15, true);

        var result = callHeatmap("MISSED_SLA", "DAY_HOUR");
        var c = cell(result, 15, 0);

        assertThat(c.value()).isCloseTo(100.0, within(0.01));
        assertThat(c.severity()).isEqualTo("CRITICAL");
    }

    // ── CONTACT_RATE metric ────────────────────────────────────────────────────

    @Test
    void contactRateComputedCorrectly() {
        // 3 contacted out of 5 = 60% → NORMAL
        insertFactContacted(1, 14, true);
        insertFactContacted(1, 14, true);
        insertFactContacted(1, 14, true);
        insertFactContacted(1, 14, false);
        insertFactContacted(1, 14, false);

        var result = callHeatmap("CONTACT_RATE", "DAY_HOUR");
        var c = cell(result, 14, 0);

        assertThat(c.value()).isCloseTo(60.0, within(0.01));
        assertThat(c.severity()).isEqualTo("NORMAL");
    }

    // ── Tenant isolation ───────────────────────────────────────────────────────

    @Test
    void tenantBDataNotVisibleToTenantA() {
        // Insert fact rows for TENANT_B only
        jdbcInsert(TENANT_B, 1, 9, 900, false, false, false);

        // TenantContextHolder is set to TENANT_A → heatmap must return empty grid
        var result = callHeatmap("FRT", "DAY_HOUR");

        assertThat(result.totalSampleSize()).isEqualTo(0);
        assertThat(result.cells()).allMatch(c -> "NO_DATA".equals(c.severity()));
    }

    @Test
    void tenantADataIsolatedFromTenantB() {
        insertFact(1, 9, 300, false);   // TENANT_A data

        // TENANT_A sees its own data
        var resultA = callHeatmap("FRT", "DAY_HOUR");
        assertThat(resultA.totalSampleSize()).isEqualTo(1);
        assertThat(cell(resultA, 9, 0).severity()).isEqualTo("GOOD");

        // TENANT_B sees nothing
        TenantContextHolder.setTenantId(TENANT_B);
        var resultB = callHeatmap("FRT", "DAY_HOUR");
        assertThat(resultB.totalSampleSize()).isEqualTo(0);
        TenantContextHolder.setTenantId(TENANT_A);
    }

    // ── Overall aggregation ────────────────────────────────────────────────────

    @Test
    void overallValueIsWeightedAverageAcrossCells() {
        // Two cells: Mon/09 has FRT=600 (1 lead), Mon/10 has FRT=1200 (3 leads)
        // Weighted avg = (600*1 + 1200*3) / 4 = 4200/4 = 1050
        insertFact(1, 9,  600,  false);
        insertFact(1, 10, 1200, false);
        insertFact(1, 10, 1200, false);
        insertFact(1, 10, 1200, false);

        var result = callHeatmap("FRT", "DAY_HOUR");

        assertThat(result.totalSampleSize()).isEqualTo(4);
        assertThat(result.overallValue()).isCloseTo(1050.0, within(1.0));
    }

    // ── VIEW MODES ─────────────────────────────────────────────────────────────

    @Test
    void leadVolumeGridReturnsCountsNotRates() {
        insertFactContacted(1, 9, true);
        insertFactContacted(1, 9, false);
        insertFactContacted(1, 10, true);

        var result = callHeatmap("LEAD_VOLUME", "DAY_HOUR");
        assertThat(cell(result, 9, 0).value()).isCloseTo(2.0, within(0.01));
        assertThat(cell(result, 10, 0).value()).isCloseTo(1.0, within(0.01));
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    private LeadResponseHeatmapResponse callHeatmap(String metric, String viewMode) {
        return heatmapService.heatmap(
                metric, viewMode,
                FACT_DATE.minusDays(10).toString(), FACT_DATE.plusDays(10).toString(),
                null, null, null, null, null);
    }

    private void insertFact(int dow, int hour, int frtSeconds, boolean missedSla) {
        jdbcInsert(TENANT_A, dow, hour, frtSeconds, missedSla, false, false);
    }

    private void insertFactMissedSla(int dow, int hour, boolean missedSla) {
        jdbc.update("""
                INSERT INTO lead_response_fact
                    (id, tenant_id, lead_id, lead_created_at,
                     missed_sla, created_day_of_week, created_hour, fact_date)
                VALUES (gen_random_uuid(), ?, gen_random_uuid(), now(),
                        ?, ?::smallint, ?::smallint, ?)
                """,
                TENANT_A, missedSla, (short) dow, (short) hour, FACT_DATE);
    }

    private void insertFactContacted(int dow, int hour, boolean contacted) {
        jdbc.update("""
                INSERT INTO lead_response_fact
                    (id, tenant_id, lead_id, lead_created_at,
                     contacted, created_day_of_week, created_hour, fact_date)
                VALUES (gen_random_uuid(), ?, gen_random_uuid(), now(),
                        ?, ?::smallint, ?::smallint, ?)
                """,
                TENANT_A, contacted, (short) dow, (short) hour, FACT_DATE);
    }

    private void jdbcInsert(UUID tenantId, int dow, int hour, Integer frtSeconds,
                            boolean missedSla, boolean contacted, boolean qualified) {
        jdbc.update("""
                INSERT INTO lead_response_fact
                    (id, tenant_id, lead_id, lead_created_at,
                     first_response_seconds, missed_sla, contacted, qualified,
                     created_day_of_week, created_hour, fact_date)
                VALUES (gen_random_uuid(), ?, gen_random_uuid(), now(),
                        ?, ?, ?, ?,
                        ?::smallint, ?::smallint, ?)
                """,
                tenantId, frtSeconds, missedSla, contacted, qualified,
                (short) dow, (short) hour, FACT_DATE);
    }

    private LeadResponseHeatmapCell cell(LeadResponseHeatmapResponse r, int x, int y) {
        return r.cells().stream()
                .filter(c -> c.xIndex() == x && c.yIndex() == y)
                .findFirst()
                .orElseThrow(() -> new AssertionError(
                        "No cell at (x=%d, y=%d)".formatted(x, y)));
    }

    // Re-export AssertJ within() for double comparisons
    private static org.assertj.core.data.Offset<Double> within(double delta) {
        return org.assertj.core.api.Assertions.within(delta);
    }
}
