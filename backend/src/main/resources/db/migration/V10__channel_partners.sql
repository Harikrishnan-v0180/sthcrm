-- V10__channel_partners.sql
-- M8: Channel Partner Management

-- ============================================================
-- CHANNEL PARTNERS
-- ============================================================
CREATE TABLE channel_partners (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    name                    VARCHAR(255) NOT NULL,
    company_name            VARCHAR(255),
    contact_person          VARCHAR(255),
    phone                   VARCHAR(20) NOT NULL,
    email                   VARCHAR(255),
    pan                     VARCHAR(10),
    gst_number              VARCHAR(15),
    rera_registration       VARCHAR(100),
    bank_account_json       TEXT,  -- TODO: encrypt at rest (DPDP hardening pass)
    agreement_start_date    DATE,
    agreement_end_date      DATE,
    agreement_doc_url       TEXT,
    status                  VARCHAR(20) NOT NULL DEFAULT 'active'
                                CHECK (status IN ('active', 'inactive', 'blacklisted')),
    address                 TEXT,
    city                    VARCHAR(100),
    state                   VARCHAR(100),
    notes                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_cp_tenant ON channel_partners (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_cp_status ON channel_partners (tenant_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_cp_phone  ON channel_partners (phone) WHERE deleted_at IS NULL;

-- ============================================================
-- CP COMMISSION STRUCTURES (per-project commission config)
-- ============================================================
CREATE TABLE cp_commission_structures (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    channel_partner_id      UUID NOT NULL REFERENCES channel_partners(id),
    project_id              UUID NOT NULL REFERENCES projects(id),
    commission_type         VARCHAR(20) NOT NULL
                                CHECK (commission_type IN ('percentage', 'fixed')),
    commission_value        NUMERIC(12,2) NOT NULL,
    payable_on              VARCHAR(20) NOT NULL
                                CHECK (payable_on IN ('booking', 'registration', 'possession')),
    effective_from          DATE NOT NULL,
    effective_to            DATE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_cpcs_tenant_cp ON cp_commission_structures (tenant_id, channel_partner_id)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_cpcs_project ON cp_commission_structures (project_id)
    WHERE deleted_at IS NULL;

-- ============================================================
-- CP COMMISSIONS (earned commissions -- STUB until Booking module Phase 5)
-- ============================================================
CREATE TABLE cp_commissions (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    channel_partner_id      UUID NOT NULL REFERENCES channel_partners(id),
    lead_id                 UUID NOT NULL REFERENCES leads(id),
    booking_id              UUID,  -- NULL until booking module (Phase 5)
    structure_id            UUID NOT NULL REFERENCES cp_commission_structures(id),
    base_amount             BIGINT NOT NULL,
    commission_amount       BIGINT NOT NULL,
    tax_amount              BIGINT NOT NULL DEFAULT 0,
    net_amount              BIGINT NOT NULL,
    status                  VARCHAR(20) NOT NULL DEFAULT 'accrued'
                                CHECK (status IN ('accrued', 'payable', 'paid', 'cancelled')),
    paid_at                 TIMESTAMPTZ,
    payment_reference       VARCHAR(255),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_cpc_tenant_cp ON cp_commissions (tenant_id, channel_partner_id)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_cpc_lead ON cp_commissions (lead_id)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_cpc_status ON cp_commissions (tenant_id, status)
    WHERE deleted_at IS NULL;

-- ============================================================
-- ADD FK FROM leads.channel_partner_id TO channel_partners
-- ============================================================
ALTER TABLE leads
    ADD CONSTRAINT fk_leads_channel_partner
    FOREIGN KEY (channel_partner_id) REFERENCES channel_partners(id);

CREATE INDEX idx_leads_channel_partner ON leads (channel_partner_id)
    WHERE deleted_at IS NULL AND channel_partner_id IS NOT NULL;
