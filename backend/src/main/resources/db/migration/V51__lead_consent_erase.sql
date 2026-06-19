-- V51 — DPDPA 2023 compliance fields for leads.
-- consent_given: lead has given explicit consent to be contacted.
-- erased_*: right-to-erasure fields; PII is zeroed when erased_at is set.

ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS consent_given         BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS consent_given_at      TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS erased_at             TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS erased_by_user_id     UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_leads_erased ON leads(erased_at) WHERE erased_at IS NOT NULL;

COMMENT ON COLUMN leads.consent_given IS 'Explicit consent to be contacted (DPDPA 2023 §6). Set at lead creation or on first outbound contact.';
COMMENT ON COLUMN leads.erased_at IS 'When set, PII fields (full_name, phone, email, alt_phone) have been zeroed. Lead row kept for pipeline history.';
