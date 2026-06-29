-- Lead response fact table: pre-aggregated from leads + first-response activity
-- Refreshed by LeadResponseFactRefreshJob (scheduled, idempotent upsert)

CREATE TABLE IF NOT EXISTS lead_response_fact (
    id                      UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID         NOT NULL,
    lead_id                 UUID         NOT NULL,
    project_id              UUID,
    team_id                 UUID,
    employee_id             UUID,
    lead_source             VARCHAR(100),
    campaign_id             UUID,
    city                    VARCHAR(100),
    locality                VARCHAR(150),
    lead_created_at         TIMESTAMPTZ  NOT NULL,
    assigned_at             TIMESTAMPTZ,
    first_response_at       TIMESTAMPTZ,
    first_response_seconds  INTEGER,
    first_response_channel  VARCHAR(50),   -- CALL | WHATSAPP | EMAIL
    contacted               BOOLEAN      NOT NULL DEFAULT false,
    qualified               BOOLEAN      NOT NULL DEFAULT false,
    site_visit_created      BOOLEAN      NOT NULL DEFAULT false,
    booked                  BOOLEAN      NOT NULL DEFAULT false,
    missed_sla              BOOLEAN      NOT NULL DEFAULT false,
    -- IST-derived calendar fields for fast group-by
    created_day_of_week     SMALLINT,      -- 1=Mon … 7=Sun (ISO)
    created_hour            SMALLINT,      -- 0-23 IST
    response_day_of_week    SMALLINT,
    response_hour           SMALLINT,
    fact_date               DATE         NOT NULL,
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_lead_response_fact_lead
    ON lead_response_fact (tenant_id, lead_id);

CREATE INDEX IF NOT EXISTS idx_lrf_tenant_date
    ON lead_response_fact (tenant_id, fact_date DESC);

CREATE INDEX IF NOT EXISTS idx_lrf_tenant_project
    ON lead_response_fact (tenant_id, project_id);

CREATE INDEX IF NOT EXISTS idx_lrf_tenant_team
    ON lead_response_fact (tenant_id, team_id);

CREATE INDEX IF NOT EXISTS idx_lrf_tenant_employee
    ON lead_response_fact (tenant_id, employee_id);

CREATE INDEX IF NOT EXISTS idx_lrf_tenant_source
    ON lead_response_fact (tenant_id, lead_source);

CREATE INDEX IF NOT EXISTS idx_lrf_missed_sla
    ON lead_response_fact (tenant_id, missed_sla)
    WHERE missed_sla = true;
