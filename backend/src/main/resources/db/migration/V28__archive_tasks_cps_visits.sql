-- V28__archive_tasks_cps_visits.sql
-- Mirror the lead-archive pattern (V27) for tasks, channel partners, and site visits.
-- Archiving is reversible "set aside" — distinct from soft-delete (deleted_at).

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE channel_partners ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE site_visits ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tasks_archived_at
    ON tasks (tenant_id, archived_at)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_channel_partners_archived_at
    ON channel_partners (tenant_id, archived_at)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_site_visits_archived_at
    ON site_visits (tenant_id, archived_at)
    WHERE deleted_at IS NULL;
