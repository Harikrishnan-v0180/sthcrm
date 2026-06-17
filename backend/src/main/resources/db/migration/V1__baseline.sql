-- V1__baseline.sql
-- STH-CRM baseline schema: tenants, audit_log, pgcrypto

-- Enable pgcrypto for UUID generation and encryption
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- TENANTS
-- ============================================================
CREATE TABLE tenants (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    code        VARCHAR(50) UNIQUE NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive', 'suspended')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenants_status ON tenants (status);

-- Seed default tenants
INSERT INTO tenants (id, name, code, status)
VALUES ('00000000-0000-0000-0000-000000000001', 'Sri Tirumala Housing', 'sth', 'active');

INSERT INTO tenants (id, name, code, status)
VALUES ('00000000-0000-0000-0000-000000000002', 'Test Tenant', 'test', 'active');

-- ============================================================
-- AUDIT LOG (immutable — no updates, no deletes)
-- Per CLAUDE.md: RERA filings depend on this
-- ============================================================
CREATE TABLE audit_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    entity_type     VARCHAR(100) NOT NULL,
    entity_id       UUID NOT NULL,
    action          VARCHAR(20) NOT NULL
                        CHECK (action IN ('CREATE', 'UPDATE', 'DELETE')),
    actor_user_id   UUID,
    before_json     JSONB,
    after_json      JSONB,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_address      VARCHAR(45),
    user_agent      TEXT
);

-- Indexes for common audit queries
CREATE INDEX idx_audit_log_tenant ON audit_log (tenant_id);
CREATE INDEX idx_audit_log_entity ON audit_log (entity_type, entity_id);
CREATE INDEX idx_audit_log_actor ON audit_log (actor_user_id);
CREATE INDEX idx_audit_log_timestamp ON audit_log (timestamp DESC);
