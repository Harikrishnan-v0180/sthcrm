-- =====================================================
-- V19: Morning Brief + Smart Nudges
-- =====================================================

-- Extend notifications with snooze/dismiss capabilities
ALTER TABLE notifications ADD COLUMN snoozed_until TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN is_dismissed BOOLEAN NOT NULL DEFAULT false;

-- Morning brief table (persisted per-user per-day)
CREATE TABLE morning_briefs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id         UUID NOT NULL REFERENCES tenants(id),
    user_id           UUID NOT NULL REFERENCES users(id),
    brief_date        DATE NOT NULL,
    visits_today      INT NOT NULL DEFAULT 0,
    tasks_due         INT NOT NULL DEFAULT 0,
    hot_leads         INT NOT NULL DEFAULT 0,
    overdue_followups INT NOT NULL DEFAULT 0,
    summary_json      JSONB,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_morning_briefs_unique ON morning_briefs(tenant_id, user_id, brief_date);
CREATE INDEX idx_notifications_snoozed ON notifications(user_id, snoozed_until) WHERE snoozed_until IS NOT NULL;
CREATE INDEX idx_notifications_dismissed ON notifications(user_id, is_dismissed) WHERE is_dismissed = true;
