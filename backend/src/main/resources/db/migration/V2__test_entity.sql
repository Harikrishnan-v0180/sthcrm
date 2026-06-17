-- V2__test_entity.sql
-- Test entity for validating audit, soft-delete, and tenant filtering infrastructure.
-- This table will be reused or dropped when real module tables are created.

CREATE TABLE test_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    name        VARCHAR(255) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_test_items_tenant ON test_items (tenant_id);
CREATE INDEX idx_test_items_deleted ON test_items (deleted_at) WHERE deleted_at IS NULL;
