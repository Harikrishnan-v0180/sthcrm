-- WhatsApp messages
CREATE TABLE whatsapp_messages (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    lead_id                 UUID REFERENCES leads(id),
    executive_user_id       UUID REFERENCES users(id),
    campaign_id             UUID,
    direction               VARCHAR(20) NOT NULL,
    message_type            VARCHAR(20) NOT NULL DEFAULT 'text',
    content                 TEXT,
    template_name           VARCHAR(255),
    template_variables_json JSONB,
    media_url               TEXT,
    media_type              VARCHAR(30),
    customer_phone          VARCHAR(20) NOT NULL,
    provider_message_id     VARCHAR(255),
    status                  VARCHAR(20) NOT NULL DEFAULT 'queued',
    sent_at                 TIMESTAMPTZ,
    delivered_at            TIMESTAMPTZ,
    read_at                 TIMESTAMPTZ,
    failed_reason           TEXT,
    cost_paise              INT,
    provider                VARCHAR(20) NOT NULL DEFAULT 'mock',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_wa_messages_lead ON whatsapp_messages(lead_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_wa_messages_campaign ON whatsapp_messages(campaign_id) WHERE campaign_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_wa_messages_provider_id ON whatsapp_messages(provider_message_id) WHERE provider_message_id IS NOT NULL;
CREATE INDEX idx_wa_messages_customer ON whatsapp_messages(tenant_id, customer_phone) WHERE deleted_at IS NULL;

-- WhatsApp templates
CREATE TABLE whatsapp_templates (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    name                VARCHAR(255) NOT NULL,
    category            VARCHAR(30) NOT NULL,
    language            VARCHAR(10) NOT NULL DEFAULT 'en',
    body_text           TEXT NOT NULL,
    variables_json      JSONB,
    meta_status         VARCHAR(20) NOT NULL DEFAULT 'draft',
    meta_template_id    VARCHAR(255),
    submitted_at        TIMESTAMPTZ,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_wa_templates_tenant ON whatsapp_templates(tenant_id) WHERE deleted_at IS NULL;

-- WhatsApp campaigns
CREATE TABLE whatsapp_campaigns (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    name                    VARCHAR(255) NOT NULL,
    template_id             UUID REFERENCES whatsapp_templates(id),
    audience_filter_json    JSONB,
    audience_count          INT,
    status                  VARCHAR(20) NOT NULL DEFAULT 'draft',
    scheduled_at            TIMESTAMPTZ,
    started_at              TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    stats_sent              INT DEFAULT 0,
    stats_delivered         INT DEFAULT 0,
    stats_read              INT DEFAULT 0,
    stats_replied           INT DEFAULT 0,
    stats_failed            INT DEFAULT 0,
    created_by_user_id      UUID NOT NULL REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_wa_campaigns_tenant ON whatsapp_campaigns(tenant_id) WHERE deleted_at IS NULL;

-- Add campaign_id FK after both tables exist
ALTER TABLE whatsapp_messages
    ADD CONSTRAINT fk_wa_messages_campaign
    FOREIGN KEY (campaign_id) REFERENCES whatsapp_campaigns(id);
