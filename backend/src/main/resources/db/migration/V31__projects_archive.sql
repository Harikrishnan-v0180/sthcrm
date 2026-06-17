-- V31__projects_archive.sql
-- Adds soft-archive support to the projects table so admins can archive
-- old / completed projects without losing inventory/booking history.
--
-- Mirrors the archived_at convention already used on leads, tasks,
-- site_visits and channel_partners.

ALTER TABLE projects
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;

-- Partial index so the common "active projects only" list stays fast.
CREATE INDEX IF NOT EXISTS idx_projects_tenant_active
    ON projects (tenant_id)
    WHERE deleted_at IS NULL AND archived_at IS NULL;
