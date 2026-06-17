-- ============================================================
-- V11: Notifications & Notification Preferences
-- ============================================================

CREATE TABLE notifications (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID NOT NULL REFERENCES tenants(id),
    user_id       UUID NOT NULL REFERENCES users(id),
    type          VARCHAR(50)  NOT NULL,
    title         VARCHAR(255) NOT NULL,
    body          TEXT,
    entity_type   VARCHAR(50),
    entity_id     UUID,
    is_read       BOOLEAN NOT NULL DEFAULT FALSE,
    read_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread
    ON notifications(tenant_id, user_id, is_read, created_at DESC);

CREATE INDEX idx_notifications_user_created
    ON notifications(tenant_id, user_id, created_at DESC);

-- ────────────────────────────────────────────────────────────

CREATE TABLE notification_preferences (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID NOT NULL REFERENCES tenants(id),
    user_id       UUID NOT NULL REFERENCES users(id),
    type          VARCHAR(50)  NOT NULL,
    in_app        BOOLEAN NOT NULL DEFAULT TRUE,
    email         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, user_id, type)
);
