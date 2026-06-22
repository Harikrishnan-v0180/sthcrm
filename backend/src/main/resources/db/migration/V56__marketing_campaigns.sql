-- V56__marketing_campaigns.sql
-- MARKETING INTELLIGENCE: CPL → CPV → CPB attribution per rupee spent
-- Extends the existing `campaigns` table (V6) with full marketing attribution
-- ============================================================

-- ── EXTEND EXISTING campaigns TABLE ──────────────────────────────────────────
-- V6 created campaigns with basic columns; add the missing marketing fields
ALTER TABLE campaigns
    ADD COLUMN IF NOT EXISTS campaign_type   VARCHAR(30)
        CHECK (campaign_type IN (
            'digital','print','outdoor','radio','tv',
            'event','nri_event','referral_program',
            'email','sms','whatsapp','influencer')),
    ADD COLUMN IF NOT EXISTS platform        VARCHAR(50)
        CHECK (platform IN (
            'meta_fb','meta_ig','google_search','google_display',
            'google_youtube','newspaper','magazine','hoarding',
            'radio','tv_channel','expo','site_event',
            'nri_event','referral','email_blast','sms_blast',
            'whatsapp_broadcast','influencer','other')),
    ADD COLUMN IF NOT EXISTS objective       VARCHAR(30)
        CHECK (objective IN (
            'brand_awareness','lead_generation','site_visit',
            'booking','re_engagement','referral')),
    ADD COLUMN IF NOT EXISTS project_id      UUID REFERENCES projects(id),
    ADD COLUMN IF NOT EXISTS spent_budget    BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS utm_source      VARCHAR(100),
    ADD COLUMN IF NOT EXISTS utm_medium      VARCHAR(100),
    ADD COLUMN IF NOT EXISTS utm_campaign    VARCHAR(100),
    ADD COLUMN IF NOT EXISTS target_audience JSONB,
    ADD COLUMN IF NOT EXISTS creatives_urls  TEXT[],
    ADD COLUMN IF NOT EXISTS managed_by      UUID REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS agency_name     VARCHAR(255);

-- Add missing indexes on campaigns
CREATE INDEX IF NOT EXISTS idx_campaigns_project ON campaigns (project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_campaigns_dates   ON campaigns (tenant_id, start_date, end_date);

-- ── DAILY CAMPAIGN SPEND & PERFORMANCE METRICS ────────────────────────────────
CREATE TABLE campaign_daily_metrics (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    campaign_id     UUID NOT NULL REFERENCES campaigns(id),
    metric_date     DATE NOT NULL,
    spend           BIGINT NOT NULL DEFAULT 0,   -- in paise
    impressions     BIGINT DEFAULT 0,
    clicks          BIGINT DEFAULT 0,
    leads_generated INT DEFAULT 0,
    ctr_pct         NUMERIC(6,3),
    cpm             BIGINT,                      -- cost per 1000 impressions (paise)
    cpc             BIGINT,                      -- cost per click (paise)
    cpl             BIGINT,                      -- cost per lead (paise)
    platform_lead_ids JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (campaign_id, metric_date)
);

CREATE INDEX idx_cdm_campaign ON campaign_daily_metrics (campaign_id, metric_date DESC);
CREATE INDEX idx_cdm_tenant   ON campaign_daily_metrics (tenant_id, metric_date DESC);

-- ── LEAD CAMPAIGN ATTRIBUTION (multi-touch) ───────────────────────────────────
CREATE TABLE lead_campaign_attributions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    campaign_id     UUID REFERENCES campaigns(id),
    platform        VARCHAR(50),
    utm_source      VARCHAR(100),
    utm_medium      VARCHAR(100),
    utm_campaign    VARCHAR(100),
    utm_content     VARCHAR(100),
    utm_term        VARCHAR(100),
    touchpoint_type VARCHAR(20) NOT NULL CHECK (touchpoint_type IN (
                        'first_touch','last_touch','assist')),
    touchpoint_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    attribution_weight NUMERIC(5,2) DEFAULT 100.0,
    platform_lead_id VARCHAR(255),
    ad_id           VARCHAR(255),
    ad_set_id       VARCHAR(255),
    landing_page_url TEXT,
    ip_address      INET,
    device_type     VARCHAR(20),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lca_lead     ON lead_campaign_attributions (lead_id, touchpoint_at DESC);
CREATE INDEX idx_lca_campaign ON lead_campaign_attributions (campaign_id);
CREATE INDEX idx_lca_tenant   ON lead_campaign_attributions (tenant_id, touchpoint_at DESC);

-- ── SITE VISIT ATTRIBUTION ────────────────────────────────────────────────────
CREATE TABLE site_visit_attribution (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    site_visit_id   UUID NOT NULL REFERENCES site_visits(id),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    campaign_id     UUID REFERENCES campaigns(id),
    attribution_type VARCHAR(20) DEFAULT 'last_touch'
                        CHECK (attribution_type IN ('first_touch','last_touch','linear')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sva_visit    ON site_visit_attribution (site_visit_id);
CREATE INDEX idx_sva_campaign ON site_visit_attribution (campaign_id);

-- ── BOOKING ATTRIBUTION ───────────────────────────────────────────────────────
CREATE TABLE booking_attribution (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    booking_id      UUID NOT NULL REFERENCES bookings(id),
    campaign_id     UUID REFERENCES campaigns(id),
    platform        VARCHAR(50),
    attribution_model VARCHAR(20) DEFAULT 'last_touch'
                        CHECK (attribution_model IN ('first_touch','last_touch','linear','time_decay')),
    booking_value   BIGINT NOT NULL,
    attributed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (booking_id)
);

CREATE INDEX idx_ba_campaign ON booking_attribution (campaign_id);
CREATE INDEX idx_ba_tenant   ON booking_attribution (tenant_id);

-- ── MARKETING EVENTS ──────────────────────────────────────────────────────────
CREATE TABLE marketing_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID REFERENCES projects(id),
    name            VARCHAR(255) NOT NULL,
    event_type      VARCHAR(30) CHECK (event_type IN (
                        'property_expo','site_event','nri_event',
                        'broker_meet','customer_referral_event','launch_event','other')),
    venue           VARCHAR(255),
    city            VARCHAR(100),
    country         VARCHAR(100) DEFAULT 'India',
    event_date      DATE NOT NULL,
    event_end_date  DATE,
    budget          BIGINT,
    actual_spend    BIGINT DEFAULT 0,
    footfall        INT DEFAULT 0,
    leads_generated INT DEFAULT 0,
    site_visits_from_event INT DEFAULT 0,
    bookings_from_event    INT DEFAULT 0,
    managed_by      UUID REFERENCES users(id),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_tenant  ON marketing_events (tenant_id);
CREATE INDEX idx_events_project ON marketing_events (project_id);
CREATE INDEX idx_events_date    ON marketing_events (event_date DESC);

-- ── CAMPAIGN ROI SUMMARY (materialized) ──────────────────────────────────────
CREATE MATERIALIZED VIEW mv_campaign_roi AS
SELECT
    c.tenant_id,
    c.id                                                            AS campaign_id,
    c.name                                                          AS campaign_name,
    c.platform,
    c.project_id,
    c.start_date,
    COALESCE(SUM(dm.spend), 0)                                      AS total_spend,
    COALESCE(SUM(dm.impressions), 0)                                AS total_impressions,
    COALESCE(SUM(dm.leads_generated), 0)                            AS platform_leads,
    COUNT(DISTINCT lca.lead_id)                                     AS crm_leads,
    COUNT(DISTINCT sva.site_visit_id)                               AS site_visits,
    COUNT(DISTINCT ba.booking_id)                                   AS bookings,
    COALESCE(SUM(ba.booking_value), 0)                              AS booking_value,
    CASE WHEN COUNT(DISTINCT lca.lead_id) > 0
         THEN COALESCE(SUM(dm.spend),0) / COUNT(DISTINCT lca.lead_id)
         ELSE NULL END                                              AS cpl_paise,
    CASE WHEN COUNT(DISTINCT sva.site_visit_id) > 0
         THEN COALESCE(SUM(dm.spend),0) / COUNT(DISTINCT sva.site_visit_id)
         ELSE NULL END                                              AS cpv_paise,
    CASE WHEN COUNT(DISTINCT ba.booking_id) > 0
         THEN COALESCE(SUM(dm.spend),0) / COUNT(DISTINCT ba.booking_id)
         ELSE NULL END                                              AS cpb_paise
FROM campaigns c
LEFT JOIN campaign_daily_metrics     dm  ON dm.campaign_id = c.id
LEFT JOIN lead_campaign_attributions lca ON lca.campaign_id = c.id
LEFT JOIN site_visit_attribution     sva ON sva.campaign_id = c.id
LEFT JOIN booking_attribution        ba  ON ba.campaign_id = c.id
WHERE c.deleted_at IS NULL
GROUP BY 1,2,3,4,5,6;

CREATE UNIQUE INDEX idx_mv_campaign_roi_id       ON mv_campaign_roi (tenant_id, campaign_id);
CREATE INDEX        idx_mv_campaign_roi_proj     ON mv_campaign_roi (tenant_id, project_id);
CREATE INDEX        idx_mv_campaign_roi_bookings ON mv_campaign_roi (tenant_id, bookings DESC);
