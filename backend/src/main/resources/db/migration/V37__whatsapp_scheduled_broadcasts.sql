-- Phase G5: persisted broadcast jobs so we can schedule them and audit history.
--
-- "Send now" broadcasts also land here so the operator gets one history view.
-- A @Scheduled poller picks up scheduled rows whose scheduled_at is now or
-- earlier and fires them. status transitions:
--   scheduled → running → completed (or failed)
--   sent immediately → running → completed in one transaction.

CREATE TABLE whatsapp_broadcasts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL,
    name            VARCHAR(180) NOT NULL,
    template_name   VARCHAR(255) NOT NULL,
    lead_ids_json   JSONB NOT NULL,
    variables_json  JSONB,
    scheduled_at    TIMESTAMPTZ,
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    status          VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    total_count     INTEGER NOT NULL DEFAULT 0,
    sent_count      INTEGER NOT NULL DEFAULT 0,
    skipped_count   INTEGER NOT NULL DEFAULT 0,
    failed_count    INTEGER NOT NULL DEFAULT 0,
    errors_json     JSONB,
    created_by_user_id UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

-- Index used by the poller: find scheduled rows whose time has come.
CREATE INDEX idx_whatsapp_broadcasts_due
    ON whatsapp_broadcasts(scheduled_at)
    WHERE status = 'scheduled' AND deleted_at IS NULL;

CREATE INDEX idx_whatsapp_broadcasts_tenant
    ON whatsapp_broadcasts(tenant_id, created_at DESC)
    WHERE deleted_at IS NULL;
