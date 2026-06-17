-- V32__call_logs_any_contact.sql
-- Lets call_logs reference any kind of contact, not just leads. Adds:
--   contact_type   ('lead' | 'channel_partner' | 'user') — required for new rows
--   contact_id     — the matching entity id (no FK because it could point at
--                    three different tables; integrity is enforced in code).
--   contact_name   — denormalized so the dialer page renders without joins.
--
-- Existing rows are back-filled to ('lead', lead_id, "") so legacy reads
-- continue to work. lead_id was already nullable in V13.

ALTER TABLE call_logs
    ADD COLUMN IF NOT EXISTS contact_type VARCHAR(20),
    ADD COLUMN IF NOT EXISTS contact_id   UUID,
    ADD COLUMN IF NOT EXISTS contact_name VARCHAR(255);

UPDATE call_logs
SET contact_type = 'lead',
    contact_id = lead_id
WHERE contact_type IS NULL AND lead_id IS NOT NULL;

-- Sanity check constraint — every call_log must point at *something*.
ALTER TABLE call_logs
    ADD CONSTRAINT call_logs_has_contact
    CHECK (contact_id IS NOT NULL OR lead_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_call_logs_contact
    ON call_logs (tenant_id, contact_type, contact_id, created_at DESC)
    WHERE deleted_at IS NULL;
