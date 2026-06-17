-- =============================================
-- V15: Email tables
-- =============================================

CREATE TABLE emails (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    lead_id                 UUID REFERENCES leads(id),
    executive_user_id       UUID REFERENCES users(id),
    to_email                VARCHAR(320) NOT NULL,
    from_email              VARCHAR(320) NOT NULL,
    from_name               VARCHAR(255),
    reply_to                VARCHAR(320),
    subject                 VARCHAR(998) NOT NULL,
    html_body               TEXT NOT NULL,
    text_body               TEXT,
    template_id             UUID,
    template_variables_json JSONB,
    provider_message_id     VARCHAR(255),
    status                  VARCHAR(20) NOT NULL DEFAULT 'queued',
    sent_at                 TIMESTAMPTZ,
    delivered_at            TIMESTAMPTZ,
    opened_at               TIMESTAMPTZ,
    clicked_at              TIMESTAMPTZ,
    bounced_at              TIMESTAMPTZ,
    failed_reason           TEXT,
    open_count              INT DEFAULT 0,
    click_count             INT DEFAULT 0,
    provider                VARCHAR(20) NOT NULL DEFAULT 'mock',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_emails_lead ON emails(lead_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_emails_provider_id ON emails(provider_message_id) WHERE provider_message_id IS NOT NULL;
CREATE INDEX idx_emails_tenant ON emails(tenant_id, to_email) WHERE deleted_at IS NULL;

CREATE TABLE email_templates (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    name                VARCHAR(255) NOT NULL,
    category            VARCHAR(30) NOT NULL,
    subject_template    VARCHAR(998) NOT NULL,
    html_body_template  TEXT NOT NULL,
    text_body_template  TEXT,
    variables_json      JSONB,
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_email_templates_tenant ON email_templates(tenant_id) WHERE deleted_at IS NULL;

ALTER TABLE emails
    ADD CONSTRAINT fk_emails_template
    FOREIGN KEY (template_id) REFERENCES email_templates(id);
