-- V27__lead_archive.sql
-- Soft-archive for leads (distinct from soft-delete in deleted_at).
-- A user can set a lead aside without losing it from history/reports.

ALTER TABLE leads ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_leads_archived_at
    ON leads (tenant_id, archived_at)
    WHERE deleted_at IS NULL;
