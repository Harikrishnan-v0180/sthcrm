-- M11: Telephony — Click-to-Call & Recording

CREATE TABLE call_logs (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(id),
    lead_id                     UUID REFERENCES leads(id),
    executive_user_id           UUID NOT NULL REFERENCES users(id),
    direction                   VARCHAR(20) NOT NULL,
    initiated_at                TIMESTAMPTZ,
    connected_at                TIMESTAMPTZ,
    ended_at                    TIMESTAMPTZ,
    duration_seconds            INT,
    ring_seconds                INT,
    customer_phone              VARCHAR(20) NOT NULL,
    executive_phone             VARCHAR(20),
    dialer_did                  VARCHAR(20),
    status                      VARCHAR(30) NOT NULL DEFAULT 'initiated',
    disposition                 VARCHAR(30),
    disposition_notes           TEXT,
    recording_url               TEXT,
    recording_status            VARCHAR(20) DEFAULT 'not_applicable',
    recording_duration_seconds  INT,
    provider                    VARCHAR(20) NOT NULL DEFAULT 'mock',
    provider_call_id            VARCHAR(255),
    cost_paise                  INT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_call_logs_lead ON call_logs(lead_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_call_logs_executive ON call_logs(executive_user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_call_logs_provider_call_id ON call_logs(provider_call_id) WHERE provider_call_id IS NOT NULL;
CREATE INDEX idx_call_logs_customer_phone ON call_logs(tenant_id, customer_phone) WHERE deleted_at IS NULL;
