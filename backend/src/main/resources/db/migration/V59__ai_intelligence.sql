-- V59__ai_intelligence.sql
-- AI / SPEED LAYER: pgvector · Lead Scoring · Speed Query History · Embeddings
-- This is what makes it a billion-dollar product — AI that knows every customer
-- ============================================================

-- Enable pgvector extension (requires PostgreSQL 15+ with pgvector installed)
CREATE EXTENSION IF NOT EXISTS vector;

-- ── LEAD AI SCORES ────────────────────────────────────────────────────────────
-- ML-computed scores refreshed daily via background worker
CREATE TABLE lead_ai_scores (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    lead_id             UUID NOT NULL REFERENCES leads(id),
    score               NUMERIC(5,2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    grade               VARCHAR(2) GENERATED ALWAYS AS (
                            CASE
                                WHEN score >= 80 THEN 'A+'
                                WHEN score >= 65 THEN 'A'
                                WHEN score >= 50 THEN 'B'
                                WHEN score >= 35 THEN 'C'
                                ELSE 'D'
                            END
                        ) STORED,
    -- Score breakdown
    intent_score        NUMERIC(5,2),       -- engagement signals
    affordability_score NUMERIC(5,2),       -- budget vs unit price match
    timeline_score      NUMERIC(5,2),       -- urgency signals
    source_quality      NUMERIC(5,2),       -- source channel quality
    activity_score      NUMERIC(5,2),       -- site visits, calls, emails opened
    -- Predictions
    booking_probability NUMERIC(5,2),       -- 0-100 probability of booking
    predicted_budget    BIGINT,             -- AI-estimated budget in paise
    predicted_bhk       SMALLINT,           -- predicted preferred BHK
    churn_risk          VARCHAR(10) DEFAULT 'medium'
                            CHECK (churn_risk IN ('critical','high','medium','low')),
    recommended_action  VARCHAR(100),       -- "Call now", "Send floor plan", "Offer site visit"
    explanation         TEXT,               -- human-readable why this score
    model_version       VARCHAR(30),        -- model/version that computed this
    computed_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (lead_id)
);

CREATE INDEX idx_las_tenant  ON lead_ai_scores (tenant_id, score DESC);
CREATE INDEX idx_las_grade   ON lead_ai_scores (tenant_id, grade);
CREATE INDEX idx_las_churn   ON lead_ai_scores (tenant_id, churn_risk)
    WHERE churn_risk IN ('critical','high');

-- ── LEAD EMBEDDINGS (for similarity search) ──────────────────────────────────
-- Dense vector of each lead's profile for "find similar booked customers" queries
CREATE TABLE lead_embeddings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    lead_id     UUID NOT NULL REFERENCES leads(id),
    embedding   vector(1536) NOT NULL,      -- OpenAI/Anthropic text-embedding-3-small dim
    content     TEXT,                       -- text that was embedded (for debugging)
    model       VARCHAR(50) NOT NULL,       -- 'text-embedding-3-small'
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (lead_id)
);

-- IVFFlat index for approximate nearest neighbour (ANN) search
-- For up to 1M rows; switch to HNSW for >1M
CREATE INDEX idx_emb_lead_ivf ON lead_embeddings
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- ── CUSTOMER EMBEDDINGS ────────────────────────────────────────────────────────
CREATE TABLE customer_embeddings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    embedding   vector(1536) NOT NULL,
    content     TEXT,
    model       VARCHAR(50) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (customer_id)
);

CREATE INDEX idx_emb_customer_ivf ON customer_embeddings
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 50);

-- ── SPEED AI QUERY HISTORY ────────────────────────────────────────────────────
-- Every "Hey Speed" query + the generated dashboard — for analytics + caching
CREATE TABLE speed_queries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    user_id         UUID NOT NULL REFERENCES users(id),
    query_text      TEXT NOT NULL,
    query_type      VARCHAR(30) DEFAULT 'dashboard'
                        CHECK (query_type IN ('dashboard','voice','mentor','morning_brief')),
    html_output     TEXT,                   -- generated HTML (compressed)
    tokens_used     INT,
    cost_usd        NUMERIC(10,6),
    latency_ms      INT,
    cache_hit       BOOLEAN DEFAULT FALSE,  -- was prompt cache warm?
    quality_rating  SMALLINT CHECK (quality_rating BETWEEN 1 AND 5),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sq_tenant  ON speed_queries (tenant_id, created_at DESC);
CREATE INDEX idx_sq_user    ON speed_queries (user_id, created_at DESC);
CREATE INDEX idx_sq_cost    ON speed_queries (tenant_id, cost_usd DESC);

-- ── SPEED DASHBOARD CACHE ─────────────────────────────────────────────────────
-- LRU cache for identical queries within a time window (serve instantly)
CREATE TABLE speed_dashboard_cache (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    query_hash      VARCHAR(64) NOT NULL,       -- SHA-256 of normalized query
    html_content    TEXT NOT NULL,
    data_snapshot   JSONB,                      -- CRM data snapshot used to generate
    hit_count       INT NOT NULL DEFAULT 1,
    expires_at      TIMESTAMPTZ NOT NULL,       -- 15 min TTL
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, query_hash)
);

CREATE INDEX idx_sdc_lookup  ON speed_dashboard_cache (tenant_id, query_hash);

-- ── AUTOMATED ALERTS ──────────────────────────────────────────────────────────
-- Rule-based alerts surfaced by Speed AI in morning brief
CREATE TABLE ai_alert_rules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    rule_name       VARCHAR(100) NOT NULL,
    rule_type       VARCHAR(30) NOT NULL CHECK (rule_type IN (
                        'collection_overdue','lead_idle','milestone_delay',
                        'rera_expiry','approval_expiry','cancellation_spike',
                        'litigation_hearing','gst_due','tds_due',
                        'booking_target_miss','low_lead_quality','cp_commission_due')),
    condition_json  JSONB NOT NULL,             -- e.g. {days: 7, threshold: 100000000}
    severity        VARCHAR(10) DEFAULT 'medium'
                        CHECK (severity IN ('critical','high','medium','low')),
    notify_roles    VARCHAR(30)[],              -- ['ADMIN','SALES_HEAD','CFO']
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_alert_instances (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    rule_id         UUID NOT NULL REFERENCES ai_alert_rules(id),
    entity_type     VARCHAR(30),                -- 'booking', 'project', 'lead' etc.
    entity_id       UUID,
    title           VARCHAR(255) NOT NULL,
    body            TEXT,
    severity        VARCHAR(10),
    status          VARCHAR(20) DEFAULT 'open'
                        CHECK (status IN ('open','acknowledged','resolved','snoozed')),
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMPTZ,
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_alert_instances_tenant ON ai_alert_instances (tenant_id, created_at DESC);
CREATE INDEX idx_alert_instances_open   ON ai_alert_instances (tenant_id, severity)
    WHERE status = 'open';

-- ── NOTIFICATION LOG (WhatsApp / SMS / Email / Push) ─────────────────────────
CREATE TABLE notification_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    recipient_type  VARCHAR(20) NOT NULL CHECK (recipient_type IN (
                        'customer','lead','channel_partner','user')),
    recipient_id    UUID NOT NULL,
    channel         VARCHAR(20) NOT NULL CHECK (channel IN (
                        'whatsapp','sms','email','push','in_app')),
    template_name   VARCHAR(100),
    subject         VARCHAR(255),
    body            TEXT,
    status          VARCHAR(20) DEFAULT 'queued'
                        CHECK (status IN ('queued','sent','delivered','failed','bounced')),
    provider        VARCHAR(30),                -- twilio, msg91, sendgrid etc.
    provider_msg_id VARCHAR(255),
    sent_at         TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notif_recipient ON notification_log (tenant_id, recipient_id, created_at DESC);
CREATE INDEX idx_notif_status    ON notification_log (tenant_id, status, created_at DESC);

-- ── USER ACTIVITY LOG (audit trail) ──────────────────────────────────────────
CREATE TABLE user_activity_log (
    id              BIGSERIAL,                  -- BIGSERIAL for high-volume append
    tenant_id       UUID NOT NULL,
    user_id         UUID NOT NULL,
    action          VARCHAR(50) NOT NULL,       -- 'LEAD_UPDATED', 'BOOKING_CREATED' etc.
    entity_type     VARCHAR(30),
    entity_id       UUID,
    before_json     JSONB,
    after_json      JSONB,
    ip_address      INET,
    user_agent      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Monthly partitions — create them via a cron / pg_partman going forward
CREATE TABLE user_activity_log_2026_01 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE user_activity_log_2026_02 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE user_activity_log_2026_03 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE user_activity_log_2026_04 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE user_activity_log_2026_05 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE user_activity_log_2026_06 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE user_activity_log_2026_07 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE user_activity_log_2026_08 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE user_activity_log_2026_09 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE user_activity_log_2026_10 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE user_activity_log_2026_11 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE user_activity_log_2026_12 PARTITION OF user_activity_log
    FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE INDEX idx_ual_user   ON user_activity_log (tenant_id, user_id, created_at DESC);
CREATE INDEX idx_ual_entity ON user_activity_log (entity_type, entity_id, created_at DESC);
