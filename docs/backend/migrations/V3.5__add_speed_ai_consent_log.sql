-- V3.5 — Audit log for Speed AI data-processing consent (DPDPA / GDPR)

CREATE TABLE IF NOT EXISTS speed_ai_consent_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    consent_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version     VARCHAR(50) NOT NULL DEFAULT 'speed_ai_consent_v1',
    ip_address  INET,
    user_agent  TEXT
);

CREATE INDEX IF NOT EXISTS idx_speed_ai_consent_user
    ON speed_ai_consent_log(user_id, consent_at DESC);

COMMENT ON TABLE speed_ai_consent_log IS 'Immutable audit record of each user accepting the Speed AI data-processing disclosure.';
