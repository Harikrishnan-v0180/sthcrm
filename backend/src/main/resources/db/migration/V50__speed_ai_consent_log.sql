-- V50 — Audit log for Speed AI data-processing consent (DPDPA 2023).
-- One row per user per acceptance of the Speed AI disclosure notice.

CREATE TABLE speed_ai_consent_log (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID        NOT NULL REFERENCES tenants(id),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    consent_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version     VARCHAR(50) NOT NULL DEFAULT 'speed_ai_consent_v1',
    ip_address  VARCHAR(45),
    user_agent  TEXT
);

CREATE INDEX idx_speed_ai_consent_user ON speed_ai_consent_log(user_id, consent_at DESC);
CREATE INDEX idx_speed_ai_consent_tenant ON speed_ai_consent_log(tenant_id);

COMMENT ON TABLE speed_ai_consent_log IS
    'Immutable audit record of each user accepting the Speed AI data-processing disclosure (DPDPA 2023).';
