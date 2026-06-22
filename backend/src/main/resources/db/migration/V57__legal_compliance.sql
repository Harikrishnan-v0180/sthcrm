-- V57__legal_compliance.sql
-- LEGAL & REGULATORY: RERA · Project Approvals · Litigation · Compliance
-- RERA non-compliance = ₹10L/day penalty + project shutdown risk
-- ============================================================

-- ── RERA PROJECT REGISTRATIONS ────────────────────────────────────────────────
CREATE TABLE rera_registrations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    project_id          UUID NOT NULL REFERENCES projects(id),
    rera_number         VARCHAR(100) NOT NULL,
    state               VARCHAR(50) NOT NULL,
    authority_name      VARCHAR(255),               -- MahaRERA, RERA Gujarat, etc.
    registration_date   DATE NOT NULL,
    validity_date       DATE NOT NULL,
    extended_to         DATE,
    status              VARCHAR(30) NOT NULL DEFAULT 'active'
                            CHECK (status IN (
                                'active','expired','extension_applied',
                                'lapsed','revoked','surrendered')),
    registered_carpet_area_sqft NUMERIC(12,2),
    total_units_registered INT,
    promoter_name       VARCHAR(255),
    promoter_pan        VARCHAR(10),
    promoter_gstin      VARCHAR(15),
    rera_portal_url     TEXT,
    certificate_url     TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (project_id, rera_number)
);

CREATE INDEX idx_rera_tenant   ON rera_registrations (tenant_id);
CREATE INDEX idx_rera_project  ON rera_registrations (project_id);
CREATE INDEX idx_rera_validity ON rera_registrations (validity_date)
    WHERE status = 'active';

-- ── RERA QUARTERLY PROGRESS REPORTS ──────────────────────────────────────────
CREATE TABLE rera_quarterly_reports (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    rera_registration_id UUID NOT NULL REFERENCES rera_registrations(id),
    project_id          UUID NOT NULL REFERENCES projects(id),
    quarter             VARCHAR(7) NOT NULL,        -- e.g. "2026-Q1"
    year                SMALLINT NOT NULL,
    quarter_number      SMALLINT NOT NULL CHECK (quarter_number BETWEEN 1 AND 4),
    due_date            DATE NOT NULL,
    submitted_date      DATE,
    status              VARCHAR(20) DEFAULT 'pending'
                            CHECK (status IN ('pending','submitted','late','defaulted')),
    units_booked        INT,
    amount_collected    BIGINT,                     -- in paise
    construction_pct    SMALLINT,
    milestones_achieved TEXT[],
    remarks             TEXT,
    submission_url      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (rera_registration_id, quarter)
);

CREATE INDEX idx_rqr_registration ON rera_quarterly_reports (rera_registration_id);
CREATE INDEX idx_rqr_due          ON rera_quarterly_reports (due_date)
    WHERE status = 'pending';

-- ── PROJECT APPROVALS ─────────────────────────────────────────────────────────
-- All statutory approvals a developer must track
CREATE TABLE project_approvals (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    tower_id        UUID REFERENCES towers(id),
    approval_type   VARCHAR(50) NOT NULL CHECK (approval_type IN (
                        'COMMENCEMENT_CERTIFICATE',
                        'BUILDING_PLAN',
                        'ENVIRONMENTAL_CLEARANCE',
                        'FIRE_NOC',
                        'STRUCTURAL_STABILITY_CERTIFICATE',
                        'WATER_CONNECTION',
                        'ELECTRICITY_CONNECTION',
                        'SEWAGE_CONNECTION',
                        'OCCUPATION_CERTIFICATE',
                        'COMPLETION_CERTIFICATE',
                        'RERA_REGISTRATION',
                        'NAREGA_CLEARANCE',
                        'CONVERSION_ORDER',
                        'LAND_USE_CHANGE',
                        'HERITAGE_CLEARANCE',
                        'AIRPORT_NOC',
                        'RAILWAY_NOC',
                        'COASTAL_ZONE_CLEARANCE',
                        'OTHER')),
    approval_number VARCHAR(200),
    issuing_authority VARCHAR(255),
    issue_date      DATE,
    expiry_date     DATE,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN (
                            'not_applied','applied','under_review',
                            'approved','rejected','expired','renewal_pending')),
    application_date DATE,
    document_url    TEXT,
    notes           TEXT,
    reminder_days_before_expiry INT DEFAULT 30,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_approvals_project  ON project_approvals (project_id);
CREATE INDEX idx_approvals_status   ON project_approvals (tenant_id, status);
CREATE INDEX idx_approvals_expiry   ON project_approvals (tenant_id, expiry_date)
    WHERE status = 'approved' AND expiry_date IS NOT NULL;

-- ── LEGAL CASES / LITIGATION ──────────────────────────────────────────────────
CREATE TABLE litigation_cases (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    project_id          UUID REFERENCES projects(id),
    booking_id          UUID REFERENCES bookings(id),
    case_number         VARCHAR(100),
    court_name          VARCHAR(255),
    court_type          VARCHAR(50) CHECK (court_type IN (
                            'RERA','NCDRC','STATE_CONSUMER','DISTRICT_CONSUMER',
                            'HIGH_COURT','SUPREME_COURT','ARBITRATION',
                            'CIVIL_COURT','CRIMINAL','OTHER')),
    complainant_type    VARCHAR(20) CHECK (complainant_type IN (
                            'CUSTOMER','COMPETITOR','AUTHORITY','EMPLOYEE',
                            'CONTRACTOR','LAND_OWNER','OTHER')),
    complainant_name    VARCHAR(255),
    matter_summary      TEXT,
    amount_claimed      BIGINT,                 -- in paise (0 if non-monetary)
    status              VARCHAR(30) NOT NULL DEFAULT 'filed'
                            CHECK (status IN (
                                'filed','under_hearing','stayed','disposed',
                                'judgment_reserved','order_received','appeal_filed',
                                'settled','withdrawn','closed')),
    filing_date         DATE,
    next_hearing_date   DATE,
    assigned_lawyer     VARCHAR(255),
    law_firm            VARCHAR(255),
    lawyer_phone        VARCHAR(20),
    risk_level          VARCHAR(10) DEFAULT 'medium'
                            CHECK (risk_level IN ('critical','high','medium','low')),
    provision_made      BIGINT DEFAULT 0,       -- amount provisioned for settlement
    outcome             TEXT,
    disposed_date       DATE,
    settlement_amount   BIGINT DEFAULT 0,
    internal_notes      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_litigation_tenant  ON litigation_cases (tenant_id);
CREATE INDEX idx_litigation_project ON litigation_cases (project_id);
CREATE INDEX idx_litigation_status  ON litigation_cases (tenant_id, status);
CREATE INDEX idx_litigation_hearing ON litigation_cases (next_hearing_date)
    WHERE status NOT IN ('disposed','closed','settled','withdrawn');
CREATE INDEX idx_litigation_risk    ON litigation_cases (tenant_id, risk_level)
    WHERE risk_level IN ('critical','high');

-- ── GST COMPLIANCE ────────────────────────────────────────────────────────────
CREATE TABLE gst_returns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    gstin           VARCHAR(15) NOT NULL,
    return_type     VARCHAR(10) NOT NULL CHECK (return_type IN (
                        'GSTR1','GSTR3B','GSTR9','GSTR9C')),
    period          VARCHAR(7) NOT NULL,            -- "2026-01" or "2025-26"
    due_date        DATE NOT NULL,
    filed_date      DATE,
    status          VARCHAR(20) DEFAULT 'pending'
                        CHECK (status IN ('pending','filed','late','nil_return')),
    tax_liability   BIGINT DEFAULT 0,               -- in paise
    tax_paid        BIGINT DEFAULT 0,
    late_fee        BIGINT DEFAULT 0,
    interest        BIGINT DEFAULT 0,
    arn             VARCHAR(100),                   -- Acknowledgement Reference Number
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, gstin, return_type, period)
);

CREATE INDEX idx_gst_tenant  ON gst_returns (tenant_id, period DESC);
CREATE INDEX idx_gst_pending ON gst_returns (due_date)
    WHERE status = 'pending';

-- ── INCOME TAX COMPLIANCE ─────────────────────────────────────────────────────
CREATE TABLE tds_filings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    tan             VARCHAR(10) NOT NULL,
    return_type     VARCHAR(10) NOT NULL CHECK (return_type IN ('24Q','26Q','27Q','27EQ')),
    quarter         VARCHAR(7) NOT NULL,            -- "2026-Q1"
    due_date        DATE NOT NULL,
    filed_date      DATE,
    status          VARCHAR(20) DEFAULT 'pending'
                        CHECK (status IN ('pending','filed','late','revised')),
    tds_deducted    BIGINT DEFAULT 0,               -- in paise
    tds_deposited   BIGINT DEFAULT 0,
    ack_number      VARCHAR(100),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, tan, return_type, quarter)
);

CREATE INDEX idx_tds_tenant  ON tds_filings (tenant_id, quarter DESC);
CREATE INDEX idx_tds_pending ON tds_filings (due_date) WHERE status = 'pending';

-- ── LAND BANK ─────────────────────────────────────────────────────────────────
CREATE TABLE land_parcels (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    project_id          UUID REFERENCES projects(id),
    survey_number       VARCHAR(200) NOT NULL,
    village             VARCHAR(100),
    taluka              VARCHAR(100),
    district            VARCHAR(100),
    state               VARCHAR(50),
    area_sqmt           NUMERIC(15,2),
    area_acres          NUMERIC(12,4),
    land_use_category   VARCHAR(50),               -- Residential, Commercial, NA etc.
    acquisition_type    VARCHAR(30) CHECK (acquisition_type IN (
                            'outright_purchase','joint_development',
                            'long_term_lease','development_rights')),
    acquisition_date    DATE,
    cost_per_sqmt       BIGINT,                    -- in paise
    total_cost          BIGINT,
    encumbrance_status  VARCHAR(20) DEFAULT 'clear'
                            CHECK (encumbrance_status IN ('clear','encumbered','disputed','under_review')),
    title_status        VARCHAR(30) DEFAULT 'clear'
                            CHECK (title_status IN ('clear','minor_defect','major_defect','disputed','insured')),
    title_insurance     BOOLEAN DEFAULT FALSE,
    title_insurance_provider VARCHAR(100),
    document_urls       TEXT[],
    lat                 NUMERIC(10,7),
    lng                 NUMERIC(10,7),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_land_tenant  ON land_parcels (tenant_id);
CREATE INDEX idx_land_project ON land_parcels (project_id) WHERE project_id IS NOT NULL;
CREATE INDEX idx_land_dispute ON land_parcels (tenant_id, encumbrance_status)
    WHERE encumbrance_status != 'clear';
