-- V5__leads.sql
-- M3: Lead Management

-- ============================================================
-- LEAD DISPLAY ID SEQUENCES
-- ============================================================
CREATE TABLE lead_display_id_sequences (
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    year        INT NOT NULL,
    next_val    BIGINT NOT NULL DEFAULT 1,
    PRIMARY KEY (tenant_id, year)
);

-- ============================================================
-- LEADS
-- ============================================================
CREATE TABLE leads (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    display_id              VARCHAR(20) NOT NULL,
    project_id              UUID REFERENCES projects(id),
    full_name               VARCHAR(255) NOT NULL,
    phone                   VARCHAR(20) NOT NULL,
    phone_hash              VARCHAR(64) NOT NULL,
    email                   VARCHAR(255),
    alt_phone               VARCHAR(20),
    source                  VARCHAR(100),
    budget_min              BIGINT,
    budget_max              BIGINT,
    preferred_bhk           VARCHAR(50),
    preferred_facing        VARCHAR(20)
                                CHECK (preferred_facing IS NULL OR preferred_facing IN (
                                    'NORTH', 'SOUTH', 'EAST', 'WEST',
                                    'NORTH_EAST', 'NORTH_WEST',
                                    'SOUTH_EAST', 'SOUTH_WEST')),
    possession_timeline     VARCHAR(100),
    current_stage           VARCHAR(30) NOT NULL DEFAULT 'fresh'
                                CHECK (current_stage IN (
                                    'fresh', 'contacted', 'qualified',
                                    'site_visit_scheduled', 'site_visited',
                                    'negotiation', 'booking', 'booked',
                                    'lost', 'junk')),
    lost_reason             TEXT,
    assigned_to_user_id     UUID REFERENCES users(id),
    assigned_at             TIMESTAMPTZ,
    assigned_by_user_id     UUID REFERENCES users(id),
    owner_team_id           UUID REFERENCES teams(id),
    channel_partner_id      UUID,
    score                   INT CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
    temperature             VARCHAR(10)
                                CHECK (temperature IS NULL OR temperature IN (
                                    'hot', 'warm', 'cold')),
    last_contacted_at       TIMESTAMPTZ,
    next_followup_at        TIMESTAMPTZ,
    created_by_user_id      UUID REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE (tenant_id, display_id)
);

CREATE INDEX idx_leads_tenant ON leads (tenant_id);
CREATE INDEX idx_leads_phone_hash ON leads (tenant_id, phone_hash);
CREATE INDEX idx_leads_stage ON leads (current_stage) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_assigned_to ON leads (assigned_to_user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_project ON leads (project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_temperature ON leads (temperature) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_next_followup ON leads (next_followup_at)
    WHERE deleted_at IS NULL AND next_followup_at IS NOT NULL;
CREATE INDEX idx_leads_created_at ON leads (created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_owner_team ON leads (owner_team_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_source ON leads (source) WHERE deleted_at IS NULL;

-- ============================================================
-- LEAD NOTES
-- ============================================================
CREATE TABLE lead_notes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id     UUID NOT NULL REFERENCES leads(id),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    user_id     UUID NOT NULL REFERENCES users(id),
    note_text   TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lead_notes_lead ON lead_notes (lead_id, created_at DESC);

-- ============================================================
-- LEAD ASSIGNMENT HISTORY
-- ============================================================
CREATE TABLE lead_assignment_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    from_user_id    UUID REFERENCES users(id),
    to_user_id      UUID NOT NULL REFERENCES users(id),
    assigned_by     UUID NOT NULL REFERENCES users(id),
    reason          TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lead_assign_history_lead ON lead_assignment_history (lead_id, created_at DESC);

-- ============================================================
-- LEAD TAGS
-- ============================================================
CREATE TABLE lead_tags (
    lead_id     UUID NOT NULL REFERENCES leads(id),
    tag         VARCHAR(100) NOT NULL,
    PRIMARY KEY (lead_id, tag)
);

CREATE INDEX idx_lead_tags_tag ON lead_tags (tag);
