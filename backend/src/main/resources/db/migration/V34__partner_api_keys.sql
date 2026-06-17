-- V34: Partner API keys
-- Lets external integrators authenticate against /api/v1/* with an X-API-Key
-- header (instead of a user JWT). Each key is tied to a tenant + acts as a
-- specific user identity (so audit trails still point at someone), with an
-- optional rate-limit override and per-key scope.

CREATE TABLE partner_api_keys (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    name            VARCHAR(120) NOT NULL,
    -- 64 hex chars = SHA-256 of the raw key. Never store the raw key itself.
    key_hash        VARCHAR(64)  NOT NULL,
    key_prefix      VARCHAR(12)  NOT NULL,            -- shown in admin UI for identification, e.g. "sth_live_a1b2"
    acts_as_user_id UUID         NOT NULL REFERENCES users(id),
    scopes          TEXT[]       NOT NULL DEFAULT ARRAY['read','write']::TEXT[],
    rate_limit_per_min INT       NOT NULL DEFAULT 60,
    created_by_user_id UUID      NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_used_at    TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ,                       -- NULL = never
    revoked_at      TIMESTAMPTZ                        -- soft revoke; we keep the row for audit
);

CREATE UNIQUE INDEX idx_partner_api_keys_hash ON partner_api_keys (key_hash);
CREATE INDEX idx_partner_api_keys_tenant ON partner_api_keys (tenant_id) WHERE revoked_at IS NULL;
