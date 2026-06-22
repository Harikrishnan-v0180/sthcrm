-- V55__construction_delivery.sql
-- CONSTRUCTION ENGINE: Progress tracking → payment demand triggers → RERA compliance
-- A ₹30,000 Cr developer has 50+ towers under construction simultaneously
-- ============================================================

-- ── CONSTRUCTION MILESTONE TEMPLATES ─────────────────────────────────────────
-- Standard milestones a developer defines once per project type
CREATE TABLE construction_milestone_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    name            VARCHAR(100) NOT NULL,   -- "Foundation", "3rd Slab", "OC Received"
    code            VARCHAR(50) NOT NULL,    -- FOUNDATION, SLAB_3, OC
    sequence        SMALLINT NOT NULL,       -- order of milestones
    description     TEXT,
    triggers_demand BOOLEAN NOT NULL DEFAULT TRUE, -- does reaching this trigger payment demand?
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cmt_tenant ON construction_milestone_templates (tenant_id);

-- ── TOWER CONSTRUCTION MILESTONES ─────────────────────────────────────────────
-- Actual milestone instances per tower with planned vs actual dates
CREATE TABLE tower_milestones (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    tower_id            UUID NOT NULL REFERENCES towers(id),
    project_id          UUID NOT NULL REFERENCES projects(id),
    template_id         UUID REFERENCES construction_milestone_templates(id),
    name                VARCHAR(100) NOT NULL,
    sequence            SMALLINT NOT NULL,
    planned_date        DATE NOT NULL,
    revised_date        DATE,               -- revised target (if delayed)
    actual_date         DATE,               -- date actually achieved
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (status IN (
                                'pending','in_progress','completed','delayed','waived')),
    completion_pct      SMALLINT DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
    delay_days          INT GENERATED ALWAYS AS (
                            CASE WHEN actual_date IS NOT NULL AND actual_date > planned_date
                                 THEN actual_date - planned_date
                                 ELSE 0 END
                        ) STORED,
    rera_reportable     BOOLEAN NOT NULL DEFAULT TRUE,
    completed_by        UUID REFERENCES users(id),
    photo_urls          TEXT[],             -- S3 URLs of site photos
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tm_tower     ON tower_milestones (tower_id, sequence);
CREATE INDEX idx_tm_project   ON tower_milestones (project_id);
CREATE INDEX idx_tm_status    ON tower_milestones (tenant_id, status);
CREATE INDEX idx_tm_delayed   ON tower_milestones (tenant_id, delay_days DESC)
    WHERE status = 'delayed';

-- ── CONSTRUCTION PROGRESS UPDATES ─────────────────────────────────────────────
-- Weekly/bi-weekly site progress log
CREATE TABLE construction_progress_updates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    tower_id        UUID NOT NULL REFERENCES towers(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    update_date     DATE NOT NULL,
    overall_pct     SMALLINT NOT NULL CHECK (overall_pct BETWEEN 0 AND 100),
    structure_pct   SMALLINT CHECK (structure_pct BETWEEN 0 AND 100),
    finishing_pct   SMALLINT CHECK (finishing_pct BETWEEN 0 AND 100),
    mep_pct         SMALLINT CHECK (mep_pct BETWEEN 0 AND 100),
    narration       TEXT,
    photo_urls      TEXT[],
    submitted_by    UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cpu_tower   ON construction_progress_updates (tower_id, update_date DESC);
CREATE INDEX idx_cpu_project ON construction_progress_updates (project_id, update_date DESC);

-- ── CONTRACTORS ───────────────────────────────────────────────────────────────
CREATE TABLE contractors (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    name            VARCHAR(255) NOT NULL,
    trade           VARCHAR(100),           -- Civil, MEP, Finishing, Landscaping
    pan             VARCHAR(10),
    gst_number      VARCHAR(15),
    contact_person  VARCHAR(255),
    phone           VARCHAR(20),
    email           VARCHAR(255),
    bank_account_json JSONB,
    status          VARCHAR(20) DEFAULT 'active'
                        CHECK (status IN ('active','inactive','blacklisted')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_contractors_tenant ON contractors (tenant_id);

-- ── CONTRACTOR WORK ORDERS ────────────────────────────────────────────────────
CREATE TABLE contractor_work_orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    contractor_id   UUID NOT NULL REFERENCES contractors(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    tower_id        UUID REFERENCES towers(id),
    wo_number       VARCHAR(50) NOT NULL,
    scope           TEXT NOT NULL,
    contract_value  BIGINT NOT NULL,    -- in paise
    start_date      DATE,
    end_date        DATE,
    status          VARCHAR(20) DEFAULT 'active'
                        CHECK (status IN ('draft','active','completed','terminated')),
    retention_pct   NUMERIC(5,2) DEFAULT 5.0,   -- % held as retention
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_wo_project    ON contractor_work_orders (project_id);
CREATE INDEX idx_wo_contractor ON contractor_work_orders (contractor_id);

-- ── CONTRACTOR BILLS ──────────────────────────────────────────────────────────
CREATE TABLE contractor_bills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    work_order_id   UUID NOT NULL REFERENCES contractor_work_orders(id),
    contractor_id   UUID NOT NULL REFERENCES contractors(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    bill_number     VARCHAR(100) NOT NULL,
    bill_date       DATE NOT NULL,
    gross_amount    BIGINT NOT NULL,
    tds_amount      BIGINT NOT NULL DEFAULT 0,
    retention_amount BIGINT NOT NULL DEFAULT 0,
    gst_amount      BIGINT NOT NULL DEFAULT 0,
    net_payable     BIGINT NOT NULL,
    status          VARCHAR(20) DEFAULT 'pending'
                        CHECK (status IN ('pending','approved','paid','disputed','cancelled')),
    approved_by     UUID REFERENCES users(id),
    payment_date    DATE,
    payment_utr     VARCHAR(100),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cb_work_order ON contractor_bills (work_order_id);
CREATE INDEX idx_cb_project    ON contractor_bills (project_id);
CREATE INDEX idx_cb_status     ON contractor_bills (tenant_id, status);

-- ── POSSESSION PROCESS ────────────────────────────────────────────────────────
CREATE TABLE possession_checklist (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    booking_id      UUID NOT NULL REFERENCES bookings(id),
    unit_id         UUID NOT NULL REFERENCES units(id),
    oc_received     BOOLEAN DEFAULT FALSE,
    oc_date         DATE,
    noc_received    BOOLEAN DEFAULT FALSE,      -- Society/Apartment NOC
    full_payment_cleared BOOLEAN DEFAULT FALSE, -- All dues cleared
    snagging_done   BOOLEAN DEFAULT FALSE,
    snagging_date   DATE,
    snagging_issues JSONB,                      -- [{item, status, resolved_at}]
    handover_date   DATE,
    handover_done   BOOLEAN DEFAULT FALSE,
    key_handover_photo_url TEXT,
    customer_satisfaction_score SMALLINT
                        CHECK (customer_satisfaction_score BETWEEN 1 AND 10),
    feedback        TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (booking_id)
);

CREATE INDEX idx_possession_tenant  ON possession_checklist (tenant_id);
CREATE INDEX idx_possession_unit    ON possession_checklist (unit_id);
CREATE INDEX idx_possession_pending ON possession_checklist (tenant_id, handover_done)
    WHERE NOT handover_done;

-- ── DEFECT / SNAGGING TRACKER ─────────────────────────────────────────────────
CREATE TABLE unit_defects (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    unit_id         UUID NOT NULL REFERENCES units(id),
    booking_id      UUID NOT NULL REFERENCES bookings(id),
    defect_type     VARCHAR(50) CHECK (defect_type IN (
                        'civil','plumbing','electrical','carpentry',
                        'painting','flooring','waterproofing','fittings','other')),
    description     TEXT NOT NULL,
    photo_urls      TEXT[],
    priority        VARCHAR(10) DEFAULT 'medium'
                        CHECK (priority IN ('critical','high','medium','low')),
    status          VARCHAR(20) DEFAULT 'open'
                        CHECK (status IN ('open','assigned','in_progress','resolved','closed')),
    assigned_to_contractor_id UUID REFERENCES contractors(id),
    reported_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    target_resolution_date DATE,
    resolved_at     TIMESTAMPTZ,
    resolution_notes TEXT,
    resolution_photo_urls TEXT[]
);

CREATE INDEX idx_defects_unit    ON unit_defects (unit_id);
CREATE INDEX idx_defects_booking ON unit_defects (booking_id);
CREATE INDEX idx_defects_status  ON unit_defects (tenant_id, status);
