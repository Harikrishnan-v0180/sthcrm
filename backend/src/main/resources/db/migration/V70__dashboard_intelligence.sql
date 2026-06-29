-- V70__dashboard_intelligence.sql
-- Intelligence dashboard: event outbox for live SSE updates,
-- pipeline OHLC for candlestick chart, and daily snapshot cache.
-- All tables follow existing tenant-isolation + UUID conventions.
-- ============================================================

-- ── DASHBOARD EVENT OUTBOX ────────────────────────────────────────────────────
-- Transactional outbox: domain events write here inside the same DB transaction.
-- A background consumer fans them to SSE subscribers and then marks them delivered.
CREATE TABLE dashboard_event_outbox (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    event_type      VARCHAR(60) NOT NULL,   -- KPI_UPDATED, BOOKING_CREATED, etc.
    payload         JSONB NOT NULL DEFAULT '{}',
    project_id      UUID,
    team_id         UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ,
    failed_at       TIMESTAMPTZ,
    retry_count     SMALLINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_outbox_tenant_unprocessed
    ON dashboard_event_outbox (tenant_id, created_at)
    WHERE processed_at IS NULL AND failed_at IS NULL;

-- ── PIPELINE DAILY OHLC ───────────────────────────────────────────────────────
-- One row per (tenant, project, date).
-- Used by the candlestick chart for pipeline movement.
CREATE TABLE pipeline_daily_ohlc (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID,                    -- NULL = all projects
    date            DATE NOT NULL,
    open_count      INTEGER NOT NULL DEFAULT 0,  -- leads in active stages at start
    high_count      INTEGER NOT NULL DEFAULT 0,  -- peak active leads that day
    low_count       INTEGER NOT NULL DEFAULT 0,  -- trough active leads that day
    close_count     INTEGER NOT NULL DEFAULT 0,  -- leads in active stages at end
    volume          INTEGER NOT NULL DEFAULT 0,  -- stage-move + booking + loss events
    new_leads       INTEGER NOT NULL DEFAULT 0,
    lost_leads      INTEGER NOT NULL DEFAULT 0,
    booked_leads    INTEGER NOT NULL DEFAULT 0,
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, project_id, date)
);

CREATE INDEX idx_ohlc_tenant_date ON pipeline_daily_ohlc (tenant_id, date DESC);
CREATE INDEX idx_ohlc_project     ON pipeline_daily_ohlc (tenant_id, project_id, date DESC)
    WHERE project_id IS NOT NULL;

-- ── DASHBOARD METRIC SNAPSHOT ─────────────────────────────────────────────────
-- Cached snapshot of expensive metrics. Refreshed every 5 minutes by a background job.
CREATE TABLE dashboard_metric_snapshot (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    snapshot_type   VARCHAR(40) NOT NULL,  -- MANAGER, EXECUTIVE, TICKER, etc.
    user_id         UUID,                  -- NULL = tenant-wide
    payload         JSONB NOT NULL DEFAULT '{}',
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '10 minutes'),
    UNIQUE (tenant_id, snapshot_type, user_id)
);

CREATE INDEX idx_snapshot_tenant_type ON dashboard_metric_snapshot (tenant_id, snapshot_type);
CREATE INDEX idx_snapshot_expiry       ON dashboard_metric_snapshot (expires_at);
