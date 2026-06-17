-- V29__add_missing_updated_at.sql
-- LossReason entity inherits `updatedAt` from TenantAwareEntity but V7 created
-- the loss_reasons table without an updated_at column. Hibernate's
-- ddl-auto=update didn't pick it up because we run against Supabase which the
-- backend doesn't have ddl-write permission on for all schemas.
--
-- Symptom: GET /api/v1/pipeline/loss-reasons returns 500 with
-- "column lr1_0.updated_at does not exist".
--
-- Backfill the column with the same default behaviour as the other tables.

ALTER TABLE loss_reasons
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
