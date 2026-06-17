-- V35: Workflow automation rules
-- One row = one if/then rule. Examples:
--   "When a lead enters stage=negotiation, create a follow-up task for the
--    sales head 24h out."
--   "When a lead from source=MagicBricks is created with budget>50L, assign
--    it to user X."
--
-- Conditions + actions are stored as JSONB so the evaluator can grow new
-- predicates and action types without schema changes. Each row carries a
-- trigger_event discriminator so the listener can filter cheaply.

CREATE TABLE workflow_rules (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id          UUID         NOT NULL REFERENCES tenants(id),
    name               VARCHAR(180) NOT NULL,
    description        TEXT,
    -- Discriminator: lead.created · lead.stage_changed · visit.completed ·
    -- task.overdue · call.completed · whatsapp.received (expand as we go).
    trigger_event      VARCHAR(60)  NOT NULL,
    -- Optional structured AND-conditions, e.g.
    -- [{"field":"toStage","op":"eq","value":"negotiation"},
    --  {"field":"score","op":"gte","value":80}]
    conditions_json    JSONB        NOT NULL DEFAULT '[]'::JSONB,
    -- Ordered list of actions to fire if all conditions match, e.g.
    -- [{"type":"assign_lead","userId":"…"},
    --  {"type":"create_task","title":"Call back","type":"followup_call",
    --   "dueInMinutes":1440}]
    actions_json       JSONB        NOT NULL DEFAULT '[]'::JSONB,
    enabled            BOOLEAN      NOT NULL DEFAULT TRUE,
    created_by_user_id UUID         NOT NULL REFERENCES users(id),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_fired_at      TIMESTAMPTZ,
    fire_count         BIGINT       NOT NULL DEFAULT 0
);

-- The evaluator queries by (tenant_id, trigger_event, enabled) on every
-- domain event — this index keeps that lookup O(log n) even with many rules.
CREATE INDEX idx_workflow_rules_lookup
    ON workflow_rules (tenant_id, trigger_event)
    WHERE enabled = TRUE;
