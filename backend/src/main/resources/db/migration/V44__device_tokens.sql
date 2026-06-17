-- V44__device_tokens.sql
-- FCM (Firebase Cloud Messaging) device registry.
-- One row per (user, device) — a user can have many devices (phone + tablet),
-- and the same device gets a new token whenever the OS rotates it, so we
-- upsert on (tenant_id, user_id, token).
--
-- Push delivery looks up tokens by user_id; the platform column lets us
-- send Android/iOS-specific payloads. last_seen_at is bumped on every
-- token-refresh ping from the client; the cleanup job archives rows that
-- haven't been seen in 60 days.

CREATE TABLE device_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    user_id     UUID NOT NULL REFERENCES users(id),
    token       VARCHAR(512) NOT NULL,
    platform    VARCHAR(16) NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
    app_version VARCHAR(32),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    CONSTRAINT uq_device_tokens_user_token UNIQUE (tenant_id, user_id, token)
);

CREATE INDEX idx_device_tokens_user_active
    ON device_tokens (tenant_id, user_id)
    WHERE deleted_at IS NULL;

-- RLS — same policy shape as the rest of the tenant-scoped tables.
ALTER TABLE device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON device_tokens
  USING (app_bypass_rls() OR tenant_id = app_current_tenant())
  WITH CHECK (app_bypass_rls() OR tenant_id = app_current_tenant());
