-- ============================================================
-- V7: Pipeline stages, stage history, loss reasons
-- ============================================================

-- 1. Pipeline stages (configuration overlay on LeadStage enum)
CREATE TABLE pipeline_stages (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    name            VARCHAR(30) NOT NULL,
    display_name    VARCHAR(100) NOT NULL,
    order_index     INT         NOT NULL,
    color           VARCHAR(30),
    sla_hours       INT,
    is_won_stage    BOOLEAN     NOT NULL DEFAULT FALSE,
    is_lost_stage   BOOLEAN     NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, name)
);

CREATE INDEX idx_pipeline_stages_tenant ON pipeline_stages(tenant_id);

-- 2. Lead stage history (every stage transition)
CREATE TABLE lead_stage_history (
    id                              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID        NOT NULL REFERENCES tenants(id),
    lead_id                         UUID        NOT NULL REFERENCES leads(id),
    from_stage                      VARCHAR(30),
    to_stage                        VARCHAR(30) NOT NULL,
    moved_by_user_id                UUID        REFERENCES users(id),
    reason                          TEXT,
    time_in_previous_stage_seconds  BIGINT,
    moved_at                        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lead_stage_history_lead   ON lead_stage_history(lead_id, moved_at);
CREATE INDEX idx_lead_stage_history_tenant ON lead_stage_history(tenant_id, to_stage);

-- 3. Loss reasons
CREATE TABLE loss_reasons (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID         NOT NULL REFERENCES tenants(id),
    name        VARCHAR(200) NOT NULL,
    category    VARCHAR(50),
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, name)
);

CREATE INDEX idx_loss_reasons_tenant ON loss_reasons(tenant_id);

-- ============================================================
-- Seed data for STH tenant
-- ============================================================
INSERT INTO pipeline_stages (tenant_id, name, display_name, order_index, color, sla_hours, is_won_stage, is_lost_stage)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'fresh',                'Fresh',                1,  'info',         24,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'contacted',            'Contacted',            2,  'neutral',      48,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'qualified',            'Qualified',            3,  'yellow',       72,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'site_visit_scheduled', 'Site Visit Scheduled', 4,  'yellow',       48,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'site_visited',         'Site Visited',         5,  'yellow',       72,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'negotiation',          'Negotiation',          6,  'red',          120,   FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'booking',              'Booking',              7,  'red',          48,    FALSE, FALSE),
    ('00000000-0000-0000-0000-000000000001', 'booked',               'Booked',               8,  'success',      NULL,  TRUE,  FALSE),
    ('00000000-0000-0000-0000-000000000001', 'lost',                 'Lost',                 9,  'neutral',      NULL,  FALSE, TRUE),
    ('00000000-0000-0000-0000-000000000001', 'junk',                 'Junk',                 10, 'neutral',      NULL,  FALSE, TRUE);

INSERT INTO loss_reasons (tenant_id, name, category)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'Budget too high',          'budget'),
    ('00000000-0000-0000-0000-000000000001', 'Found better deal',        'competition'),
    ('00000000-0000-0000-0000-000000000001', 'Location not suitable',    'location'),
    ('00000000-0000-0000-0000-000000000001', 'Possession timeline',      'timing'),
    ('00000000-0000-0000-0000-000000000001', 'Loan not approved',        'budget'),
    ('00000000-0000-0000-0000-000000000001', 'Changed mind',             'other'),
    ('00000000-0000-0000-0000-000000000001', 'Not responding',           'other'),
    ('00000000-0000-0000-0000-000000000001', 'Other',                    'other');
