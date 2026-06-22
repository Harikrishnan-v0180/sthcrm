package in.thebotcompany.sthcrm.dashboard.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.dashboard.dto.SpeedSummaryResponse;
import in.thebotcompany.sthcrm.dashboard.dto.SpeedSummaryResponse.DefaulterRow;
import in.thebotcompany.sthcrm.dashboard.dto.SpeedSummaryResponse.RecentBooking;
import in.thebotcompany.sthcrm.dashboard.dto.SpeedSummaryResponse.TowerProgress;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SpeedSummaryService {

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  private final NamedParameterJdbcTemplate jdbc;

  public SpeedSummaryService(NamedParameterJdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public SpeedSummaryResponse getSummary() {
    UUID tenantId = TenantContextHolder.getTenantId();
    LocalDate today = LocalDate.now(IST);
    LocalDate monthStart = today.withDayOfMonth(1);

    var params = new MapSqlParameterSource()
        .addValue("tenantId", tenantId)
        .addValue("monthStart", monthStart)
        .addValue("today", today);

    int bookingsMtd = countBookingsMtd(params);
    long bookingsRevenueMtd = sumBookingsRevenueMtd(params);
    int bookingsTotal = countBookingsTotal(params);
    long collectionsMtd = sumCollectionsMtd(params);
    long overdueAmount = sumOverdueAmount(params);
    int overdueCount = countOverdue(params);
    List<DefaulterRow> defaulters = fetchTopDefaulters(params);
    List<TowerProgress> towers = fetchTowerProgress(params);
    List<RecentBooking> recentBookings = fetchRecentBookings(params);

    return new SpeedSummaryResponse(
        bookingsMtd, bookingsRevenueMtd, bookingsTotal,
        collectionsMtd, overdueAmount, overdueCount,
        defaulters, towers, recentBookings);
  }

  private int countBookingsMtd(MapSqlParameterSource p) {
    String sql = """
        SELECT COUNT(*) FROM bookings
        WHERE tenant_id = :tenantId
          AND deleted_at IS NULL
          AND status NOT IN ('cancelled','refund_processed')
          AND booking_date >= :monthStart AND booking_date <= :today
        """;
    Integer result = jdbc.queryForObject(sql, p, Integer.class);
    return result != null ? result : 0;
  }

  private long sumBookingsRevenueMtd(MapSqlParameterSource p) {
    String sql = """
        SELECT COALESCE(SUM(total_sale_value), 0) FROM bookings
        WHERE tenant_id = :tenantId
          AND deleted_at IS NULL
          AND status NOT IN ('cancelled','refund_processed')
          AND booking_date >= :monthStart AND booking_date <= :today
        """;
    Long result = jdbc.queryForObject(sql, p, Long.class);
    return result != null ? result : 0L;
  }

  private int countBookingsTotal(MapSqlParameterSource p) {
    String sql = """
        SELECT COUNT(*) FROM bookings
        WHERE tenant_id = :tenantId
          AND deleted_at IS NULL
          AND status NOT IN ('cancelled','refund_processed')
        """;
    Integer result = jdbc.queryForObject(sql, p, Integer.class);
    return result != null ? result : 0;
  }

  private long sumCollectionsMtd(MapSqlParameterSource p) {
    String sql = """
        SELECT COALESCE(SUM(amount), 0) FROM payment_receipts
        WHERE tenant_id = :tenantId
          AND is_reversed = FALSE
          AND payment_date >= :monthStart AND payment_date <= :today
        """;
    Long result = jdbc.queryForObject(sql, p, Long.class);
    return result != null ? result : 0L;
  }

  private long sumOverdueAmount(MapSqlParameterSource p) {
    String sql = """
        SELECT COALESCE(SUM(balance_outstanding), 0) FROM payment_demands
        WHERE tenant_id = :tenantId AND status = 'overdue'
        """;
    Long result = jdbc.queryForObject(sql, p, Long.class);
    return result != null ? result : 0L;
  }

  private int countOverdue(MapSqlParameterSource p) {
    String sql = """
        SELECT COUNT(*) FROM payment_demands
        WHERE tenant_id = :tenantId AND status = 'overdue'
        """;
    Integer result = jdbc.queryForObject(sql, p, Integer.class);
    return result != null ? result : 0;
  }

  private List<DefaulterRow> fetchTopDefaulters(MapSqlParameterSource p) {
    String sql = """
        SELECT
            c.full_name                                             AS buyer_name,
            SUM(pd.balance_outstanding)                            AS overdue_amount,
            MAX(CAST(CURRENT_DATE - pd.due_date AS INT))           AS days_since_overdue,
            b.display_id                                           AS booking_display_id
        FROM payment_demands pd
        JOIN bookings b  ON b.id = pd.booking_id
        JOIN customers c ON c.id = b.customer_id
        WHERE pd.tenant_id = :tenantId AND pd.status = 'overdue'
        GROUP BY c.full_name, b.display_id
        ORDER BY overdue_amount DESC
        LIMIT 10
        """;
    return jdbc.query(sql, p, (rs, rowNum) -> new DefaulterRow(
        rs.getString("buyer_name"),
        rs.getLong("overdue_amount"),
        rs.getInt("days_since_overdue"),
        rs.getString("booking_display_id")
    ));
  }

  private List<TowerProgress> fetchTowerProgress(MapSqlParameterSource p) {
    String sql = """
        SELECT
            t.name                                          AS tower_name,
            pr.name                                         AS project_name,
            COALESCE(AVG(tm.completion_pct)::INT, 0)        AS completion_pct,
            COUNT(*) FILTER (WHERE tm.status = 'delayed')   AS delayed_count,
            COUNT(*)                                         AS total_milestones
        FROM tower_milestones tm
        JOIN towers t   ON t.id = tm.tower_id
        JOIN projects pr ON pr.id = tm.project_id
        WHERE tm.tenant_id = :tenantId
        GROUP BY t.id, t.name, pr.name
        ORDER BY pr.name, t.name
        LIMIT 20
        """;
    return jdbc.query(sql, p, (rs, rowNum) -> new TowerProgress(
        rs.getString("tower_name"),
        rs.getString("project_name"),
        rs.getInt("completion_pct"),
        rs.getInt("delayed_count"),
        rs.getInt("total_milestones")
    ));
  }

  private List<RecentBooking> fetchRecentBookings(MapSqlParameterSource p) {
    String sql = """
        SELECT
            b.display_id,
            c.full_name                 AS customer_name,
            pr.name                     AS project_name,
            b.total_sale_value,
            b.booking_date::TEXT        AS booking_date,
            b.status::TEXT              AS status,
            COALESCE(u.name, '')        AS executive_name
        FROM bookings b
        JOIN customers c  ON c.id = b.customer_id
        JOIN projects pr  ON pr.id = b.project_id
        LEFT JOIN users u ON u.id = b.assigned_executive_id
        WHERE b.tenant_id = :tenantId
          AND b.deleted_at IS NULL
          AND b.status NOT IN ('cancelled','refund_processed')
        ORDER BY b.booking_date DESC
        LIMIT 20
        """;
    return jdbc.query(sql, p, (rs, rowNum) -> new RecentBooking(
        rs.getString("display_id"),
        rs.getString("customer_name"),
        rs.getString("project_name"),
        rs.getLong("total_sale_value"),
        rs.getString("booking_date"),
        rs.getString("status"),
        rs.getString("executive_name")
    ));
  }
}
