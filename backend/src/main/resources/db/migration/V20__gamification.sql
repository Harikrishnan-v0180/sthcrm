-- =====================================================
-- V20: Leaderboards, Achievements, Streaks, Recognition
-- =====================================================

-- ── Leaderboard configuration ────────────────────────────────────────

CREATE TABLE leaderboard_configs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    metric      VARCHAR(30) NOT NULL,       -- bookings, site_visits, calls_connected, conversion_rate
    cycle       VARCHAR(10) NOT NULL,       -- daily, weekly, monthly
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, metric, cycle)
);

CREATE INDEX idx_leaderboard_configs_tenant
    ON leaderboard_configs(tenant_id, is_active) WHERE deleted_at IS NULL;

-- ── Materialized leaderboard entries (refreshed by scheduled job) ────

CREATE TABLE leaderboard_entries (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    config_id   UUID NOT NULL REFERENCES leaderboard_configs(id),
    user_id     UUID NOT NULL REFERENCES users(id),
    cycle_start DATE NOT NULL,              -- start of the current cycle period
    score       DOUBLE PRECISION NOT NULL DEFAULT 0,
    rank        INT NOT NULL DEFAULT 0,
    previous_rank INT,                      -- rank from previous cycle (for trend arrows)
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, config_id, cycle_start, user_id)
);

CREATE INDEX idx_leaderboard_entries_ranking
    ON leaderboard_entries(tenant_id, config_id, cycle_start, rank)
    WHERE deleted_at IS NULL;

-- ── Achievement thresholds (configurable per tenant) ─────────────────

CREATE TABLE achievement_thresholds (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    metric      VARCHAR(30) NOT NULL,       -- same as leaderboard metric
    tier        VARCHAR(10) NOT NULL,       -- bronze, silver, gold, diamond
    threshold   INT NOT NULL,               -- monthly count to unlock this tier
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, metric, tier)
);

CREATE INDEX idx_achievement_thresholds_tenant
    ON achievement_thresholds(tenant_id) WHERE deleted_at IS NULL;

-- ── Executive achievements (unlocked tiers) ──────────────────────────

CREATE TABLE executive_achievements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    user_id         UUID NOT NULL REFERENCES users(id),
    threshold_id    UUID NOT NULL REFERENCES achievement_thresholds(id),
    unlocked_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    current_value   INT NOT NULL DEFAULT 0, -- value at time of unlock
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, threshold_id, user_id)
);

CREATE INDEX idx_executive_achievements_user
    ON executive_achievements(tenant_id, user_id) WHERE deleted_at IS NULL;

-- ── Streak quotas (configurable per tenant) ──────────────────────────

CREATE TABLE streak_quotas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    streak_type VARCHAR(20) NOT NULL,       -- calls, followups
    daily_quota INT NOT NULL DEFAULT 10,
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, streak_type)
);

-- ── Executive streaks ────────────────────────────────────────────────

CREATE TABLE executive_streaks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    user_id         UUID NOT NULL REFERENCES users(id),
    streak_type     VARCHAR(20) NOT NULL,   -- calls, followups
    current_count   INT NOT NULL DEFAULT 0, -- consecutive days
    longest_count   INT NOT NULL DEFAULT 0,
    last_activity_date DATE,                -- last date quota was met
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, user_id, streak_type)
);

CREATE INDEX idx_executive_streaks_user
    ON executive_streaks(tenant_id, user_id) WHERE deleted_at IS NULL;

-- ── Manager recognition posts ────────────────────────────────────────

CREATE TABLE recognition_posts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    executive_user_id   UUID NOT NULL REFERENCES users(id),
    posted_by_user_id   UUID NOT NULL REFERENCES users(id),
    message             TEXT NOT NULL,
    deleted_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_recognition_posts_tenant
    ON recognition_posts(tenant_id, created_at DESC) WHERE deleted_at IS NULL;

-- ── Seed default leaderboard configs for existing tenants ────────────

INSERT INTO leaderboard_configs (tenant_id, metric, cycle)
SELECT t.id, m.metric, c.cycle
FROM tenants t
CROSS JOIN (VALUES ('bookings'), ('site_visits'), ('calls_connected'), ('conversion_rate')) AS m(metric)
CROSS JOIN (VALUES ('daily'), ('weekly'), ('monthly')) AS c(cycle);

-- ── Seed default achievement thresholds for existing tenants ─────────

INSERT INTO achievement_thresholds (tenant_id, metric, tier, threshold)
SELECT t.id, vals.metric, vals.tier, vals.threshold
FROM tenants t
CROSS JOIN (VALUES
    ('bookings', 'bronze', 3),
    ('bookings', 'silver', 8),
    ('bookings', 'gold', 15),
    ('bookings', 'diamond', 25),
    ('site_visits', 'bronze', 10),
    ('site_visits', 'silver', 25),
    ('site_visits', 'gold', 50),
    ('site_visits', 'diamond', 80),
    ('calls_connected', 'bronze', 50),
    ('calls_connected', 'silver', 120),
    ('calls_connected', 'gold', 250),
    ('calls_connected', 'diamond', 400)
) AS vals(metric, tier, threshold);

-- ── Seed default streak quotas for existing tenants ──────────────────

INSERT INTO streak_quotas (tenant_id, streak_type, daily_quota)
SELECT t.id, vals.streak_type, vals.quota
FROM tenants t
CROSS JOIN (VALUES ('calls', 10), ('followups', 5)) AS vals(streak_type, quota);
