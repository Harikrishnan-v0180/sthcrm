-- V3.6 — Tamper-proof audit log for all Speed AI write operations

CREATE TABLE IF NOT EXISTS speed_ai_audit (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tool_name   VARCHAR(100) NOT NULL,
    lead_id     UUID REFERENCES leads(id) ON DELETE SET NULL,
    payload     JSONB,
    result      JSONB,
    ip_address  INET
);

-- Queries: "what did user X do?" and "what happened to lead Y?"
CREATE INDEX IF NOT EXISTS idx_speed_ai_audit_user
    ON speed_ai_audit(user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_speed_ai_audit_lead
    ON speed_ai_audit(lead_id)
    WHERE lead_id IS NOT NULL;

COMMENT ON TABLE speed_ai_audit IS 'Append-only audit log. Every Speed AI write tool call (move_lead_stage, create_task, etc.) produces one row. Never delete rows from this table.';
COMMENT ON COLUMN speed_ai_audit.tool_name IS 'move_lead_stage | create_task | complete_task | create_site_visit | add_lead_note | assign_lead';
