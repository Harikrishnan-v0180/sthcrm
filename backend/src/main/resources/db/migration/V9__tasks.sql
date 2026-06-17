-- ========================================================
-- V9: Follow-up & Task Management
-- ========================================================

CREATE TABLE tasks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    lead_id             UUID NOT NULL REFERENCES leads(id),
    assigned_user_id    UUID NOT NULL REFERENCES users(id),
    created_by_user_id  UUID NOT NULL REFERENCES users(id),
    type                VARCHAR(30) NOT NULL CHECK (type IN ('followup_call', 'followup_whatsapp', 'followup_meeting', 'site_visit', 'custom')),
    status              VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'skipped', 'overdue')),
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    scheduled_for       TIMESTAMPTZ NOT NULL,
    due_by              TIMESTAMPTZ NOT NULL,
    completed_at        TIMESTAMPTZ,
    completion_notes    TEXT,
    skip_reason         TEXT,
    next_task_id        UUID REFERENCES tasks(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_tasks_tenant_status_scheduled ON tasks (tenant_id, status, scheduled_for);
CREATE INDEX idx_tasks_lead ON tasks (lead_id);
CREATE INDEX idx_tasks_assigned_status_scheduled ON tasks (assigned_user_id, status, scheduled_for);

CREATE TABLE task_reminders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id         UUID NOT NULL REFERENCES tasks(id),
    channel         VARCHAR(20) NOT NULL CHECK (channel IN ('push', 'sms', 'whatsapp')),
    scheduled_at    TIMESTAMPTZ NOT NULL,
    sent_at         TIMESTAMPTZ,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_task_reminders_status_scheduled ON task_reminders (status, scheduled_at);
