-- V3.4 — DPDPA 2023: right to erasure fields on leads

ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_at            TIMESTAMPTZ;

-- Index for the nightly hard-delete job
CREATE INDEX IF NOT EXISTS idx_leads_deletion_requested
    ON leads(deletion_requested_at)
    WHERE deletion_requested_at IS NOT NULL;

COMMENT ON COLUMN leads.deletion_requested_at IS 'Set when SUPER_ADMIN calls DELETE /leads/{id}/erase. Hard delete scheduled 30 days after this.';
COMMENT ON COLUMN leads.deleted_at            IS 'Set immediately on erasure request; PII anonymized at this point.';
