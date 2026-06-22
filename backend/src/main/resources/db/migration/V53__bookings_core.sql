-- V53__bookings_core.sql
-- BOOKINGS ENGINE: The financial heart of a ₹30,000 Cr developer
-- Covers: Bookings · Payment Plans · Milestones · Cost Breakup · Loan Details
-- ============================================================

-- ── ENUM TYPES ────────────────────────────────────────────────────────────────
CREATE TYPE booking_status AS ENUM (
    'token_received',       -- Token paid, unit locked
    'booking_form_signed',  -- Booking application complete
    'agreement_pending',    -- Agreement to Sale not yet executed
    'agreement_signed',     -- ATS/Sale Agreement executed
    'registered',           -- Sale deed registered
    'possession_pending',   -- OC received, handover not done
    'possession_given',     -- Unit handed over
    'cancelled',            -- Cancelled by buyer or developer
    'refund_processed'      -- Refund issued post-cancellation
);

CREATE TYPE payment_plan_type AS ENUM (
    'construction_linked',  -- Pay per construction milestone
    'down_payment',         -- 10–20% upfront, rest on possession
    'flexi',                -- Hybrid: some upfront, rest CLP
    'subvention',           -- Builder pays EMI till possession
    'time_linked'           -- Pay on fixed dates regardless of construction
);

CREATE TYPE demand_status AS ENUM (
    'pending',       -- Due but not sent
    'sent',          -- Demand letter sent to customer
    'partially_paid',
    'paid',
    'overdue',       -- Past due date, unpaid
    'waived'
);

CREATE TYPE loan_status AS ENUM (
    'not_applied',
    'applied',
    'sanctioned',
    'partially_disbursed',
    'fully_disbursed',
    'rejected',
    'closed'
);

-- ── CUSTOMERS (post-booking buyer profile) ────────────────────────────────────
CREATE TABLE customers (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    lead_id             UUID REFERENCES leads(id),           -- Original lead (if converted)
    display_id          VARCHAR(20) NOT NULL,                -- CUS-2026-00001
    salutation          VARCHAR(10),
    full_name           VARCHAR(255) NOT NULL,
    phone               VARCHAR(20) NOT NULL,
    phone_hash          VARCHAR(64) NOT NULL,
    alt_phone           VARCHAR(20),
    email               VARCHAR(255),

    -- Demographics
    date_of_birth       DATE,
    gender              VARCHAR(10) CHECK (gender IN ('M','F','OTHER')),
    nationality         VARCHAR(50) DEFAULT 'Indian',
    is_nri              BOOLEAN NOT NULL DEFAULT FALSE,
    country_of_residence VARCHAR(100),

    -- Employment
    employment_type     VARCHAR(30) CHECK (employment_type IN (
                            'salaried','self_employed','business_owner',
                            'professional','retired','nri_salaried','nri_business')),
    employer_name       VARCHAR(255),
    annual_income       BIGINT,                              -- stored in paise

    -- Addresses
    permanent_address   JSONB,  -- {line1, line2, city, state, pin, country}
    correspondence_address JSONB,
    communication_pref  VARCHAR(10) DEFAULT 'BOTH'
                            CHECK (communication_pref IN ('SMS','EMAIL','BOTH','WHATSAPP')),
    language_pref       VARCHAR(30) DEFAULT 'en',

    -- Portal
    portal_user_id      UUID REFERENCES users(id),          -- Customer portal access
    portal_invited_at   TIMESTAMPTZ,

    -- Referral
    referred_by_customer_id UUID REFERENCES customers(id),
    referred_by_cp_id   UUID REFERENCES channel_partners(id),

    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE (tenant_id, display_id)
);

CREATE INDEX idx_customers_tenant     ON customers (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_phone_hash ON customers (tenant_id, phone_hash);
CREATE INDEX idx_customers_lead       ON customers (lead_id) WHERE lead_id IS NOT NULL;
CREATE INDEX idx_customers_nri        ON customers (tenant_id, is_nri) WHERE deleted_at IS NULL;

-- ── CUSTOMER KYC DOCUMENTS ────────────────────────────────────────────────────
CREATE TABLE customer_kyc (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID NOT NULL REFERENCES customers(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    doc_type        VARCHAR(30) NOT NULL CHECK (doc_type IN (
                        'PAN','AADHAAR','PASSPORT','VOTER_ID','DRIVING_LICENSE',
                        'FORM_16','ITR','SALARY_SLIP','BANK_STATEMENT',
                        'OCI_CARD','POA')),
    doc_number      VARCHAR(100),
    doc_number_hash VARCHAR(64),                 -- hashed for compliance
    file_url        TEXT NOT NULL,               -- S3 presigned URL
    file_name       VARCHAR(255),
    verified        BOOLEAN DEFAULT FALSE,
    verified_by     UUID REFERENCES users(id),
    verified_at     TIMESTAMPTZ,
    expiry_date     DATE,                        -- for passport
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kyc_customer ON customer_kyc (customer_id);
CREATE INDEX idx_kyc_tenant   ON customer_kyc (tenant_id);

-- ── CO-APPLICANTS ─────────────────────────────────────────────────────────────
CREATE TABLE customer_co_applicants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID NOT NULL REFERENCES customers(id),  -- primary buyer
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    full_name       VARCHAR(255) NOT NULL,
    relation        VARCHAR(50),                             -- spouse, parent, sibling
    phone           VARCHAR(20),
    pan             VARCHAR(10),
    income          BIGINT,                                  -- in paise
    employment_type VARCHAR(30),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_co_applicants_customer ON customer_co_applicants (customer_id);

-- ── NRI POWER OF ATTORNEY ─────────────────────────────────────────────────────
CREATE TABLE customer_poa (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID NOT NULL REFERENCES customers(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    poa_holder_name VARCHAR(255) NOT NULL,
    poa_holder_phone VARCHAR(20),
    poa_holder_address TEXT,
    notarized       BOOLEAN DEFAULT FALSE,
    apostilled      BOOLEAN DEFAULT FALSE,
    country_notarized_in VARCHAR(100),
    valid_from      DATE,
    valid_until     DATE,
    document_url    TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_poa_customer ON customer_poa (customer_id);

-- ── BOOKINGS ──────────────────────────────────────────────────────────────────
CREATE TABLE bookings (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    display_id              VARCHAR(20) NOT NULL,           -- BK-2026-00042
    unit_id                 UUID NOT NULL REFERENCES units(id),
    project_id              UUID NOT NULL REFERENCES projects(id),
    customer_id             UUID NOT NULL REFERENCES customers(id),
    lead_id                 UUID REFERENCES leads(id),

    -- Sourcing
    assigned_executive_id   UUID REFERENCES users(id),
    channel_partner_id      UUID REFERENCES channel_partners(id),
    cp_executive_name       VARCHAR(255),

    -- Booking financial
    total_sale_value        BIGINT NOT NULL,                -- in paise (all inclusive)
    token_amount            BIGINT NOT NULL,
    token_received_at       TIMESTAMPTZ,

    -- Status lifecycle
    status                  booking_status NOT NULL DEFAULT 'token_received',
    payment_plan_type       payment_plan_type NOT NULL,
    cancellation_reason     TEXT,
    cancelled_at            TIMESTAMPTZ,
    cancelled_by            UUID REFERENCES users(id),
    forfeiture_amount       BIGINT DEFAULT 0,               -- amount to forfeit on cancel

    -- Key dates
    booking_date            DATE NOT NULL,
    agreement_date          DATE,
    registration_date       DATE,
    possession_date_committed DATE,
    possession_date_actual  DATE,

    -- Notes
    special_terms           TEXT,                           -- any negotiated deviations
    internal_notes          TEXT,

    created_by              UUID REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE (tenant_id, display_id),
    UNIQUE (unit_id)                                        -- one active booking per unit
);

CREATE INDEX idx_bookings_tenant      ON bookings (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bookings_unit        ON bookings (unit_id);
CREATE INDEX idx_bookings_customer    ON bookings (customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bookings_project     ON bookings (project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bookings_status      ON bookings (tenant_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_bookings_cp          ON bookings (channel_partner_id) WHERE channel_partner_id IS NOT NULL;
CREATE INDEX idx_bookings_exec        ON bookings (assigned_executive_id);
CREATE INDEX idx_bookings_date        ON bookings (booking_date DESC);

-- ── BOOKING COST BREAKUP ──────────────────────────────────────────────────────
-- Every rupee that makes up total_sale_value — auditable line items
CREATE TABLE booking_cost_breakup (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id      UUID NOT NULL REFERENCES bookings(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    component       VARCHAR(50) NOT NULL CHECK (component IN (
                        'BSP',            -- Basic Sale Price
                        'FLOOR_RISE',     -- ₹X per sqft per floor
                        'PLC_FACING',     -- Preferential Location Charge - facing
                        'PLC_FLOOR',      -- Preferential Location Charge - floor
                        'PLC_VIEW',       -- Park/pool/road view premium
                        'PARKING_COVERED','PARKING_OPEN',
                        'CLUB_MEMBERSHIP',
                        'MAINTENANCE_DEPOSIT',
                        'LEGAL_CHARGES',
                        'IFMS',           -- Interest Free Maintenance Security
                        'POWER_BACKUP',
                        'EV_CHARGING',
                        'GST',
                        'STAMP_DUTY',
                        'REGISTRATION_FEE',
                        'OTHER')),
    label           VARCHAR(100),         -- custom label if component = OTHER
    quantity        NUMERIC(10,3),        -- sqft for BSP/PLC, count for parking
    rate            BIGINT,               -- rate per unit (paise/sqft or flat amount)
    amount          BIGINT NOT NULL,      -- final amount in paise
    is_negotiated   BOOLEAN DEFAULT FALSE,
    original_amount BIGINT,               -- amount before negotiation
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cost_breakup_booking ON booking_cost_breakup (booking_id);

-- ── PAYMENT PLAN SCHEDULE ─────────────────────────────────────────────────────
CREATE TABLE payment_milestones (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id          UUID NOT NULL REFERENCES bookings(id),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    milestone_number    SMALLINT NOT NULL,                  -- 1,2,3...
    name                VARCHAR(255) NOT NULL,              -- e.g. "On Booking", "Slab 3"
    trigger_type        VARCHAR(30) NOT NULL CHECK (trigger_type IN (
                            'on_booking', 'construction', 'time_based', 'possession')),
    trigger_description TEXT,                               -- "On completion of 5th slab"
    due_date            DATE,
    amount              BIGINT NOT NULL,                    -- in paise
    percentage          NUMERIC(5,2),                      -- % of total for reference
    demand_raised       BOOLEAN NOT NULL DEFAULT FALSE,
    demand_raised_at    TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_milestones_booking ON payment_milestones (booking_id, milestone_number);
CREATE INDEX idx_milestones_due     ON payment_milestones (tenant_id, due_date)
    WHERE NOT demand_raised;

-- ── HOME LOAN TRACKING ────────────────────────────────────────────────────────
CREATE TABLE booking_loans (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id              UUID NOT NULL REFERENCES bookings(id),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    bank_name               VARCHAR(255) NOT NULL,
    bank_branch             VARCHAR(255),
    loan_amount             BIGINT NOT NULL,                -- sanctioned in paise
    loan_account_number     VARCHAR(100),
    sanction_date           DATE,
    sanction_letter_url     TEXT,
    status                  loan_status NOT NULL DEFAULT 'not_applied',
    disbursed_amount        BIGINT NOT NULL DEFAULT 0,
    last_disbursement_date  DATE,
    balance_to_disburse     BIGINT GENERATED ALWAYS AS (loan_amount - disbursed_amount) STORED,
    -- Subvention
    is_subvention           BOOLEAN DEFAULT FALSE,
    subvention_till_date    DATE,
    interest_rate_pa        NUMERIC(5,2),
    emi_amount              BIGINT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_loans_booking ON booking_loans (booking_id);
CREATE INDEX idx_loans_status  ON booking_loans (tenant_id, status);
