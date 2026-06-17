-- V6__lead_sources.sql
-- M4: Lead Sources & Aggregation

-- ============================================================
-- LEAD SOURCES
-- ============================================================
CREATE TABLE lead_sources (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    name                    VARCHAR(255) NOT NULL,
    type                    VARCHAR(30) NOT NULL
                                CHECK (type IN (
                                    'portal', 'social_media', 'paid_ads',
                                    'organic', 'offline', 'referral',
                                    'channel_partner', 'other')),
    is_active               BOOLEAN NOT NULL DEFAULT true,
    webhook_token           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    field_mapping_json      JSONB,
    default_assignee_rule   VARCHAR(30) NOT NULL DEFAULT 'round_robin'
                                CHECK (default_assignee_rule IN (
                                    'round_robin', 'manager_choice', 'specific_user')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE (tenant_id, name)
);

CREATE INDEX idx_lead_sources_tenant ON lead_sources (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lead_sources_webhook ON lead_sources (webhook_token);

-- ============================================================
-- CAMPAIGNS
-- ============================================================
CREATE TABLE campaigns (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(id),
    source_id                   UUID NOT NULL REFERENCES lead_sources(id),
    name                        VARCHAR(255) NOT NULL,
    start_date                  DATE,
    end_date                    DATE,
    budget                      BIGINT,
    cost_per_lead_estimated     BIGINT,
    target_lead_count           INT,
    target_conversion_rate      NUMERIC(5, 2),
    meta_data_json              JSONB,
    status                      VARCHAR(20) NOT NULL DEFAULT 'active'
                                    CHECK (status IN ('active', 'paused', 'completed')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_campaigns_tenant ON campaigns (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_campaigns_source ON campaigns (source_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_campaigns_status ON campaigns (status) WHERE deleted_at IS NULL;

-- ============================================================
-- RAW LEAD INTAKE (webhook payloads)
-- ============================================================
CREATE TABLE raw_lead_intake (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id           UUID NOT NULL REFERENCES lead_sources(id),
    campaign_id         UUID REFERENCES campaigns(id),
    raw_payload_json    JSONB NOT NULL,
    processed           BOOLEAN NOT NULL DEFAULT false,
    lead_id             UUID REFERENCES leads(id),
    error_message       TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_raw_lead_intake_source ON raw_lead_intake (source_id);
CREATE INDEX idx_raw_lead_intake_processed ON raw_lead_intake (processed) WHERE processed = false;

-- ============================================================
-- ALTER LEADS: add source_id and campaign_id FKs
-- ============================================================
ALTER TABLE leads ADD COLUMN source_id UUID REFERENCES lead_sources(id);
ALTER TABLE leads ADD COLUMN campaign_id UUID REFERENCES campaigns(id);

CREATE INDEX idx_leads_source_id ON leads (source_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_leads_campaign_id ON leads (campaign_id) WHERE deleted_at IS NULL;

-- ============================================================
-- SEED DEFAULT SOURCES for STH tenant
-- ============================================================
INSERT INTO lead_sources (tenant_id, name, type, is_active, field_mapping_json, default_assignee_rule)
VALUES
    ('00000000-0000-0000-0000-000000000001', '99acres', 'portal', true,
     '{"fullName": "name", "phone": "mobile", "email": "email"}', 'round_robin'),
    ('00000000-0000-0000-0000-000000000001', 'MagicBricks', 'portal', true,
     '{"fullName": "name", "phone": "phone", "email": "email"}', 'round_robin'),
    ('00000000-0000-0000-0000-000000000001', 'Housing.com', 'portal', true,
     '{"fullName": "name", "phone": "contact_number", "email": "email_id"}', 'round_robin'),
    ('00000000-0000-0000-0000-000000000001', 'Facebook Lead Ads', 'social_media', true,
     '{"fullName": "full_name", "phone": "phone_number", "email": "email"}', 'round_robin'),
    ('00000000-0000-0000-0000-000000000001', 'Google Ads', 'paid_ads', true,
     '{"fullName": "name", "phone": "phone", "email": "email"}', 'round_robin'),
    ('00000000-0000-0000-0000-000000000001', 'Walk-in', 'offline', true,
     '{"fullName": "name", "phone": "phone", "email": "email"}', 'manager_choice'),
    ('00000000-0000-0000-0000-000000000001', 'Reference', 'referral', true,
     '{"fullName": "name", "phone": "phone", "email": "email"}', 'manager_choice'),
    ('00000000-0000-0000-0000-000000000001', 'Channel Partner', 'channel_partner', true,
     '{"fullName": "name", "phone": "phone", "email": "email"}', 'specific_user');
