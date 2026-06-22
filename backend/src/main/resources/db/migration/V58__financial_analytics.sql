-- V58__financial_analytics.sql
-- FINANCIAL ANALYTICS: The CFO and founder's command center
-- Pre-computed views for Speed AI — sub-100ms dashboard query response
-- ============================================================

-- ── PROJECT FINANCIAL SUMMARY (materialized) ──────────────────────────────────
-- The single most queried view in the entire system
CREATE MATERIALIZED VIEW mv_project_financials AS
WITH booking_totals AS (
    SELECT
        b.tenant_id,
        b.project_id,
        COUNT(*)                                                AS total_bookings,
        SUM(b.total_sale_value)                                 AS total_booking_value,
        COUNT(*) FILTER (WHERE b.status = 'registered')        AS registered_count,
        COUNT(*) FILTER (WHERE b.status = 'cancelled')         AS cancelled_count,
        COUNT(*) FILTER (WHERE b.status = 'possession_given')  AS possession_given_count
    FROM bookings b
    WHERE b.deleted_at IS NULL
    GROUP BY 1, 2
),
collection_totals AS (
    SELECT
        r.tenant_id,
        b.project_id,
        SUM(r.amount)                                           AS total_collected,
        SUM(r.amount) FILTER (
            WHERE r.payment_date >= DATE_TRUNC('month', now())
        )                                                       AS collected_this_month,
        SUM(r.amount) FILTER (
            WHERE r.payment_date >= DATE_TRUNC('year', now())
        )                                                       AS collected_this_year
    FROM payment_receipts r
    JOIN bookings b ON b.id = r.booking_id
    WHERE r.is_reversed = FALSE
    GROUP BY 1, 2
),
demand_totals AS (
    SELECT
        d.tenant_id,
        b.project_id,
        SUM(d.balance_outstanding)                              AS total_outstanding,
        SUM(d.balance_outstanding) FILTER (
            WHERE d.status = 'overdue'
        )                                                       AS overdue_amount
    FROM payment_demands d
    JOIN bookings b ON b.id = d.booking_id
    WHERE d.status IN ('sent','partially_paid','overdue')
    GROUP BY 1, 2
),
unit_counts AS (
    SELECT
        u.tenant_id,
        u.project_id,
        COUNT(*)                                                AS total_units,
        COUNT(*) FILTER (WHERE u.status = 'available')         AS available_units,
        COUNT(*) FILTER (WHERE u.status = 'booked')            AS booked_units,
        COUNT(*) FILTER (WHERE u.status = 'blocked')           AS blocked_units,
        COUNT(*) FILTER (WHERE u.status = 'sold')              AS sold_units
    FROM units u
    WHERE u.deleted_at IS NULL
    GROUP BY 1, 2
),
construction_avg AS (
    SELECT
        tm.tenant_id,
        tm.project_id,
        AVG(tm.completion_pct)                                  AS avg_construction_pct,
        COUNT(*) FILTER (WHERE tm.status = 'delayed')          AS delayed_milestones
    FROM tower_milestones tm
    GROUP BY 1, 2
)
SELECT
    p.tenant_id,
    p.id                                                        AS project_id,
    p.name                                                      AS project_name,
    p.city,
    p.status                                                    AS project_status,
    COALESCE(uc.total_units, 0)                                 AS total_units,
    COALESCE(uc.available_units, 0)                             AS available_units,
    COALESCE(uc.booked_units, 0)                                AS booked_units,
    COALESCE(uc.sold_units, 0)                                  AS sold_units,
    COALESCE(bt.total_bookings, 0)                              AS total_bookings,
    COALESCE(bt.total_booking_value, 0)                         AS total_booking_value,
    COALESCE(ct.total_collected, 0)                             AS total_collected,
    COALESCE(ct.collected_this_month, 0)                        AS collected_this_month,
    COALESCE(ct.collected_this_year, 0)                         AS collected_this_year,
    COALESCE(dt.total_outstanding, 0)                           AS total_outstanding,
    COALESCE(dt.overdue_amount, 0)                              AS overdue_amount,
    CASE WHEN COALESCE(bt.total_booking_value, 0) > 0
         THEN ROUND(
             COALESCE(ct.total_collected, 0)::NUMERIC
             / bt.total_booking_value::NUMERIC * 100, 2
         )
         ELSE 0 END                                             AS collection_pct,
    COALESCE(ca.avg_construction_pct, 0)                        AS avg_construction_pct,
    COALESCE(ca.delayed_milestones, 0)                          AS delayed_milestones,
    COALESCE(bt.cancelled_count, 0)                             AS cancellations,
    now()                                                       AS refreshed_at
FROM projects p
LEFT JOIN unit_counts        uc ON uc.project_id = p.id
LEFT JOIN booking_totals     bt ON bt.project_id = p.id AND bt.tenant_id = p.tenant_id
LEFT JOIN collection_totals  ct ON ct.project_id = p.id AND ct.tenant_id = p.tenant_id
LEFT JOIN demand_totals      dt ON dt.project_id = p.id AND dt.tenant_id = p.tenant_id
LEFT JOIN construction_avg   ca ON ca.project_id = p.id AND ca.tenant_id = p.tenant_id
WHERE p.deleted_at IS NULL;

CREATE UNIQUE INDEX idx_mv_pf_project  ON mv_project_financials (tenant_id, project_id);
CREATE INDEX        idx_mv_pf_tenant   ON mv_project_financials (tenant_id);
CREATE INDEX        idx_mv_pf_overdue  ON mv_project_financials (tenant_id, overdue_amount DESC);

-- ── EXECUTIVE KPI SNAPSHOT (the 8AM morning brief view) ──────────────────────
CREATE MATERIALIZED VIEW mv_executive_kpis AS
SELECT
    p.tenant_id,
    -- Today
    COUNT(b.id) FILTER (
        WHERE b.booking_date = CURRENT_DATE
    )                                                           AS bookings_today,
    COALESCE(SUM(b.total_sale_value) FILTER (
        WHERE b.booking_date = CURRENT_DATE
    ), 0)                                                       AS booking_value_today,
    -- This week
    COUNT(b.id) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('week', CURRENT_DATE)
    )                                                           AS bookings_this_week,
    -- This month
    COUNT(b.id) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('month', CURRENT_DATE)
    )                                                           AS bookings_this_month,
    COALESCE(SUM(b.total_sale_value) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('month', CURRENT_DATE)
    ), 0)                                                       AS booking_value_this_month,
    -- Collections
    COALESCE(SUM(r.amount), 0)                                  AS collections_today,
    -- Leads
    COUNT(DISTINCT l.id) FILTER (
        WHERE l.created_at >= CURRENT_DATE
    )                                                           AS leads_today,
    -- Outstanding
    COALESCE(SUM(pd.balance_outstanding), 0)                    AS total_overdue,
    now()                                                       AS refreshed_at
FROM projects p
LEFT JOIN bookings         b  ON b.project_id = p.id AND b.deleted_at IS NULL
LEFT JOIN payment_receipts r  ON r.tenant_id = p.tenant_id
                               AND r.payment_date = CURRENT_DATE
                               AND r.is_reversed = FALSE
LEFT JOIN leads            l  ON l.tenant_id = p.tenant_id
LEFT JOIN payment_demands  pd ON pd.tenant_id = p.tenant_id AND pd.status = 'overdue'
WHERE p.deleted_at IS NULL
GROUP BY p.tenant_id;

CREATE UNIQUE INDEX idx_mv_kpi_tenant ON mv_executive_kpis (tenant_id);

-- ── SALES EXECUTIVE LEADERBOARD (materialized) ────────────────────────────────
CREATE MATERIALIZED VIEW mv_sales_leaderboard AS
SELECT
    b.tenant_id,
    b.assigned_executive_id                                     AS executive_id,
    u.full_name                                                 AS executive_name,
    COUNT(b.id) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('month', CURRENT_DATE)
    )                                                           AS bookings_this_month,
    COALESCE(SUM(b.total_sale_value) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('month', CURRENT_DATE)
    ), 0)                                                       AS value_this_month,
    COUNT(b.id) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('year', CURRENT_DATE)
    )                                                           AS bookings_ytd,
    COALESCE(SUM(b.total_sale_value) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('year', CURRENT_DATE)
    ), 0)                                                       AS value_ytd,
    COUNT(DISTINCT sv.lead_id) FILTER (
        WHERE sv.scheduled_at >= DATE_TRUNC('month', CURRENT_DATE)
    )                                                           AS site_visits_this_month,
    now()                                                       AS refreshed_at
FROM bookings b
JOIN users u ON u.id = b.assigned_executive_id
LEFT JOIN site_visits sv ON sv.assigned_executive_user_id = b.assigned_executive_id
WHERE b.deleted_at IS NULL
GROUP BY 1, 2, 3;

CREATE UNIQUE INDEX idx_mv_lb_exec    ON mv_sales_leaderboard (tenant_id, executive_id);
CREATE INDEX        idx_mv_lb_value   ON mv_sales_leaderboard (tenant_id, value_this_month DESC);

-- ── CP PERFORMANCE SUMMARY ────────────────────────────────────────────────────
CREATE MATERIALIZED VIEW mv_cp_performance AS
SELECT
    b.tenant_id,
    b.channel_partner_id,
    cp.name                                                     AS firm_name,
    cp.city                                                     AS cp_city,
    COUNT(b.id)                                                 AS total_bookings,
    COUNT(b.id) FILTER (
        WHERE b.booking_date >= DATE_TRUNC('month', CURRENT_DATE)
    )                                                           AS bookings_this_month,
    COALESCE(SUM(b.total_sale_value), 0)                        AS total_booking_value,
    COALESCE(SUM(cpp.gross_commission), 0)                      AS total_commission_accrued,
    COALESCE(SUM(cpp.net_payable) FILTER (
        WHERE cpp.payment_status = 'pending'
    ), 0)                                                       AS commission_pending_payout,
    now()                                                       AS refreshed_at
FROM bookings b
JOIN channel_partners cp ON cp.id = b.channel_partner_id
LEFT JOIN cp_commission_payouts cpp ON cpp.booking_id = b.id
WHERE b.deleted_at IS NULL AND b.channel_partner_id IS NOT NULL
GROUP BY 1, 2, 3, 4;

CREATE UNIQUE INDEX idx_mv_cp_perf_cp    ON mv_cp_performance (tenant_id, channel_partner_id);
CREATE INDEX        idx_mv_cp_perf_value ON mv_cp_performance (tenant_id, total_booking_value DESC);

-- ── CASH FLOW PROJECTION (12-month rolling) ──────────────────────────────────
-- Pre-computed expected inflows from unmet payment milestones
CREATE MATERIALIZED VIEW mv_cashflow_projection AS
SELECT
    pm.tenant_id,
    b.project_id,
    DATE_TRUNC('month', pm.due_date)                            AS month,
    SUM(pm.amount)                                              AS expected_inflow,
    COUNT(*)                                                    AS milestone_count
FROM payment_milestones pm
JOIN bookings b ON b.id = pm.booking_id
WHERE pm.demand_raised = FALSE
  AND pm.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '12 months'
  AND b.status NOT IN ('cancelled','refund_processed')
  AND b.deleted_at IS NULL
GROUP BY 1, 2, 3
ORDER BY 3;

CREATE INDEX idx_mv_cf_tenant  ON mv_cashflow_projection (tenant_id, month);
CREATE INDEX idx_mv_cf_project ON mv_cashflow_projection (tenant_id, project_id, month);

-- ── LEAD FUNNEL SUMMARY ────────────────────────────────────────────────────────
CREATE MATERIALIZED VIEW mv_lead_funnel AS
SELECT
    l.tenant_id,
    l.project_id,
    DATE_TRUNC('month', l.created_at)                           AS month,
    COUNT(*)                                                    AS total_leads,
    COUNT(*) FILTER (WHERE l.current_stage = 'new')            AS stage_new,
    COUNT(*) FILTER (WHERE l.current_stage = 'contacted')      AS stage_contacted,
    COUNT(*) FILTER (WHERE l.current_stage = 'site_visit_scheduled') AS stage_sv_scheduled,
    COUNT(*) FILTER (WHERE l.current_stage = 'site_visit_done') AS stage_sv_done,
    COUNT(*) FILTER (WHERE l.current_stage = 'negotiation')    AS stage_negotiation,
    COUNT(*) FILTER (WHERE l.current_stage = 'booked')         AS stage_booked,
    COUNT(*) FILTER (WHERE l.current_stage = 'lost')           AS stage_lost,
    COUNT(*) FILTER (WHERE l.current_stage = 'booked')::NUMERIC
        / NULLIF(COUNT(*), 0) * 100                            AS conversion_rate_pct
FROM leads l
WHERE l.deleted_at IS NULL
GROUP BY 1, 2, 3;

CREATE INDEX idx_mv_lf_tenant  ON mv_lead_funnel (tenant_id, month DESC);
CREATE INDEX idx_mv_lf_project ON mv_lead_funnel (tenant_id, project_id, month DESC);

-- ── REFRESH FUNCTION (called by a nightly cron) ───────────────────────────────
CREATE OR REPLACE FUNCTION refresh_all_materialized_views()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_project_financials;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_executive_kpis;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_sales_leaderboard;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cp_performance;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_cashflow_projection;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_lead_funnel;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_debtors_aging;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_monthly_collections;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_campaign_roi;
END;
$$;

COMMENT ON FUNCTION refresh_all_materialized_views IS
    'Call nightly at 02:00 IST via pg_cron or AWS EventBridge → Lambda';
