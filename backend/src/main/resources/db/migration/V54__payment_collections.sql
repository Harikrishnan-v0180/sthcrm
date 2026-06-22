-- V54__payment_collections.sql
-- COLLECTIONS ENGINE: The #1 metric a ₹30,000 Cr founder checks every morning
-- Covers: Demand Letters · Payment Receipts · Debtors Aging · Refunds · CP Payouts
-- ============================================================

-- ── PAYMENT DEMANDS ───────────────────────────────────────────────────────────
-- A demand is a formal request sent to the customer to pay their milestone
CREATE TABLE payment_demands (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    booking_id          UUID NOT NULL REFERENCES bookings(id),
    milestone_id        UUID NOT NULL REFERENCES payment_milestones(id),
    demand_number       VARCHAR(50) NOT NULL,               -- DMD-2026-042-01
    amount_demanded     BIGINT NOT NULL,                    -- in paise
    gst_amount          BIGINT NOT NULL DEFAULT 0,
    total_payable       BIGINT GENERATED ALWAYS AS (amount_demanded + gst_amount) STORED,
    due_date            DATE NOT NULL,
    status              demand_status NOT NULL DEFAULT 'pending',
    sent_at             TIMESTAMPTZ,
    sent_via            VARCHAR(20)[],                      -- {email, sms, whatsapp}
    reminder_count      SMALLINT NOT NULL DEFAULT 0,
    last_reminder_at    TIMESTAMPTZ,
    amount_received     BIGINT NOT NULL DEFAULT 0,          -- cumulative received
    balance_outstanding BIGINT GENERATED ALWAYS AS (
                            (amount_demanded + gst_amount) - amount_received
                        ) STORED,
    waiver_reason       TEXT,
    waived_by           UUID REFERENCES users(id),
    waived_at           TIMESTAMPTZ,
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_demands_booking    ON payment_demands (booking_id);
CREATE INDEX idx_demands_tenant     ON payment_demands (tenant_id);
CREATE INDEX idx_demands_status     ON payment_demands (tenant_id, status);
CREATE INDEX idx_demands_due        ON payment_demands (due_date)
    WHERE status IN ('sent','pending','partially_paid','overdue');
CREATE INDEX idx_demands_overdue    ON payment_demands (tenant_id, due_date)
    WHERE status = 'overdue';

-- ── PAYMENT RECEIPTS ──────────────────────────────────────────────────────────
-- Every single rupee received — immutable once created
CREATE TABLE payment_receipts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    booking_id          UUID NOT NULL REFERENCES bookings(id),
    demand_id           UUID REFERENCES payment_demands(id), -- which demand this pays
    receipt_number      VARCHAR(50) NOT NULL,               -- RCP-2026-00123
    amount              BIGINT NOT NULL,                    -- in paise
    gst_amount          BIGINT NOT NULL DEFAULT 0,
    payment_date        DATE NOT NULL,
    payment_mode        VARCHAR(30) NOT NULL CHECK (payment_mode IN (
                            'NEFT','RTGS','IMPS','CHEQUE','DD',
                            'UPI','ONLINE_PORTAL','CASH','FIRC')), -- FIRC for NRI
    bank_name           VARCHAR(100),
    utr_number          VARCHAR(100),                       -- UTR/reference number
    cheque_number       VARCHAR(50),
    cheque_date         DATE,
    cheque_bank         VARCHAR(100),
    firc_number         VARCHAR(100),                       -- For NRI forex remittance
    notes               TEXT,
    is_reversed         BOOLEAN NOT NULL DEFAULT FALSE,     -- bounced cheque etc.
    reversed_at         TIMESTAMPTZ,
    reversal_reason     TEXT,
    receipt_url         TEXT,                               -- PDF of issued receipt
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, receipt_number)
);

CREATE INDEX idx_receipts_booking  ON payment_receipts (booking_id, payment_date DESC);
CREATE INDEX idx_receipts_tenant   ON payment_receipts (tenant_id);
CREATE INDEX idx_receipts_demand   ON payment_receipts (demand_id);
CREATE INDEX idx_receipts_date     ON payment_receipts (tenant_id, payment_date DESC);
CREATE INDEX idx_receipts_utr      ON payment_receipts (utr_number) WHERE utr_number IS NOT NULL;

-- ── LOAN DISBURSEMENTS ────────────────────────────────────────────────────────
CREATE TABLE loan_disbursements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id         UUID NOT NULL REFERENCES booking_loans(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    booking_id      UUID NOT NULL REFERENCES bookings(id),
    demand_id       UUID REFERENCES payment_demands(id),
    tranche_number  SMALLINT NOT NULL,
    amount          BIGINT NOT NULL,
    disbursed_at    DATE NOT NULL,
    utr_number      VARCHAR(100),
    bank_letter_url TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_disb_loan    ON loan_disbursements (loan_id);
CREATE INDEX idx_disb_booking ON loan_disbursements (booking_id);

-- ── DEBTORS AGING VIEW (materialized, refreshed nightly) ─────────────────────
-- Pre-computed aging buckets for the Speed AI collections dashboard
CREATE MATERIALIZED VIEW mv_debtors_aging AS
SELECT
    d.tenant_id,
    d.booking_id,
    b.customer_id,
    b.project_id,
    b.unit_id,
    u.unit_number,
    p.name                                              AS project_name,
    c.full_name                                         AS customer_name,
    c.phone,
    SUM(d.balance_outstanding)                          AS total_outstanding,
    SUM(CASE WHEN now() - d.due_date BETWEEN INTERVAL '0 days'
                                         AND INTERVAL '30 days'
             THEN d.balance_outstanding ELSE 0 END)     AS bucket_0_30,
    SUM(CASE WHEN now() - d.due_date BETWEEN INTERVAL '31 days'
                                         AND INTERVAL '60 days'
             THEN d.balance_outstanding ELSE 0 END)     AS bucket_31_60,
    SUM(CASE WHEN now() - d.due_date BETWEEN INTERVAL '61 days'
                                         AND INTERVAL '90 days'
             THEN d.balance_outstanding ELSE 0 END)     AS bucket_61_90,
    SUM(CASE WHEN now() - d.due_date > INTERVAL '90 days'
             THEN d.balance_outstanding ELSE 0 END)     AS bucket_90_plus,
    MAX(d.due_date)                                     AS last_due_date,
    COUNT(*)                                            AS open_demand_count
FROM payment_demands d
JOIN bookings       b ON b.id = d.booking_id
JOIN customers      c ON c.id = b.customer_id
JOIN units          u ON u.id = b.unit_id
JOIN projects       p ON p.id = b.project_id
WHERE d.status IN ('sent','partially_paid','overdue')
  AND b.deleted_at IS NULL
GROUP BY 1,2,3,4,5,6,7,8,9;

CREATE UNIQUE INDEX idx_mv_debtors_booking  ON mv_debtors_aging (tenant_id, booking_id);
CREATE INDEX        idx_mv_debtors_project  ON mv_debtors_aging (tenant_id, project_id);
CREATE INDEX        idx_mv_debtors_90plus   ON mv_debtors_aging (tenant_id, bucket_90_plus DESC)
    WHERE bucket_90_plus > 0;

-- ── CANCELLATIONS ─────────────────────────────────────────────────────────────
CREATE TABLE booking_cancellations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    booking_id          UUID NOT NULL REFERENCES bookings(id),
    cancellation_date   DATE NOT NULL,
    requested_by        VARCHAR(20) NOT NULL CHECK (requested_by IN ('CUSTOMER','DEVELOPER')),
    reason_category     VARCHAR(50) CHECK (reason_category IN (
                            'financial_hardship','changed_mind','better_deal',
                            'delayed_possession','quality_concern','property_dispute',
                            'nri_regulatory','loan_rejected','personal','developer_initiated',
                            'other')),
    reason_detail       TEXT,
    total_paid          BIGINT NOT NULL,                    -- total received from customer
    forfeiture_amount   BIGINT NOT NULL DEFAULT 0,         -- amount to keep
    refund_amount       BIGINT GENERATED ALWAYS AS (total_paid - forfeiture_amount) STORED,
    refund_status       VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (refund_status IN ('pending','processing','paid','disputed')),
    refund_date         DATE,
    refund_utr          VARCHAR(100),
    approved_by         UUID REFERENCES users(id),
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cancellations_tenant  ON booking_cancellations (tenant_id);
CREATE INDEX idx_cancellations_booking ON booking_cancellations (booking_id);
CREATE INDEX idx_cancellations_date    ON booking_cancellations (cancellation_date DESC);

-- ── CHANNEL PARTNER COMMISSION PAYOUTS ────────────────────────────────────────
-- Full financial lifecycle: accrued → payable → TDS deducted → GST → paid
CREATE TABLE cp_commission_payouts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    channel_partner_id      UUID NOT NULL REFERENCES channel_partners(id),
    commission_id           UUID NOT NULL REFERENCES cp_commissions(id),
    booking_id              UUID NOT NULL REFERENCES bookings(id),

    gross_commission        BIGINT NOT NULL,                -- in paise
    tds_rate                NUMERIC(5,2) NOT NULL DEFAULT 2.0, -- 2% TDS (Sec 194C)
    tds_amount              BIGINT NOT NULL,
    gst_rate                NUMERIC(5,2) NOT NULL DEFAULT 18.0,
    gst_amount              BIGINT NOT NULL DEFAULT 0,
    net_payable             BIGINT NOT NULL,                -- gross - TDS

    cp_gst_invoice_number   VARCHAR(100),
    cp_gst_invoice_date     DATE,
    cp_gst_invoice_url      TEXT,

    payment_status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                                CHECK (payment_status IN (
                                    'pending','processing','paid','on_hold','disputed')),
    paid_date               DATE,
    payment_utr             VARCHAR(100),
    payment_mode            VARCHAR(20) CHECK (payment_mode IN ('NEFT','RTGS','IMPS','CHEQUE')),

    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cp_payouts_tenant ON cp_commission_payouts (tenant_id);
CREATE INDEX idx_cp_payouts_cp     ON cp_commission_payouts (channel_partner_id);
CREATE INDEX idx_cp_payouts_status ON cp_commission_payouts (tenant_id, payment_status);

-- ── MONTHLY COLLECTION SUMMARY (materialized) ─────────────────────────────────
CREATE MATERIALIZED VIEW mv_monthly_collections AS
SELECT
    r.tenant_id,
    r.booking_id,
    b.project_id,
    DATE_TRUNC('month', r.payment_date)                  AS month,
    SUM(r.amount)                                        AS amount_collected,
    SUM(r.gst_amount)                                    AS gst_collected,
    COUNT(*)                                             AS receipt_count
FROM payment_receipts r
JOIN bookings b ON b.id = r.booking_id
WHERE r.is_reversed = FALSE
GROUP BY 1,2,3,4;

CREATE INDEX idx_mv_monthly_col_tenant   ON mv_monthly_collections (tenant_id, month DESC);
CREATE INDEX idx_mv_monthly_col_project  ON mv_monthly_collections (tenant_id, project_id, month DESC);

-- ── FK: update cp_commissions to reference bookings ──────────────────────────
ALTER TABLE cp_commissions
    ADD CONSTRAINT fk_cp_commissions_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(id);

CREATE INDEX idx_cpc_booking ON cp_commissions (booking_id) WHERE booking_id IS NOT NULL;

-- ── BOOKING STATUS HISTORY ────────────────────────────────────────────────────
CREATE TABLE booking_status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id  UUID NOT NULL REFERENCES bookings(id),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    from_status booking_status,
    to_status   booking_status NOT NULL,
    changed_by  UUID REFERENCES users(id),
    notes       TEXT,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bsh_booking ON booking_status_history (booking_id, changed_at DESC);
