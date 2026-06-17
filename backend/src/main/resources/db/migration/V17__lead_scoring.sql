-- M16: Lead Scoring (Rule-based v1)
-- Append-only score history table (no soft-delete)

CREATE TABLE lead_scores (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    score           INT NOT NULL CHECK (score >= 0 AND score <= 100),
    tier            VARCHAR(10) NOT NULL CHECK (tier IN ('hot', 'warm', 'cold')),
    factors_json    JSONB NOT NULL,
    model_version   VARCHAR(20) NOT NULL DEFAULT 'rule_v1',
    calculated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lead_scores_lead ON lead_scores (lead_id, calculated_at DESC);
CREATE INDEX idx_lead_scores_tenant ON lead_scores (tenant_id, calculated_at DESC);
