-- Phase G2: AI classification of inbound WhatsApp messages + lead-level opt-out.
--
-- Two changes:
-- 1. whatsapp_messages gets an intent (classified by Claude) and a suggested_reply
--    that the executive can use verbatim or modify.
-- 2. leads gets a do_not_contact flag. Once a lead replies "stop"/"unsubscribe",
--    we set this and all outbound automation skips them (DPDP + Meta policy).

ALTER TABLE whatsapp_messages
    ADD COLUMN intent VARCHAR(40),
    ADD COLUMN suggested_reply TEXT;

CREATE INDEX idx_whatsapp_messages_intent
    ON whatsapp_messages(tenant_id, intent)
    WHERE intent IS NOT NULL AND deleted_at IS NULL;

ALTER TABLE leads
    ADD COLUMN do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN opted_out_at TIMESTAMPTZ;

CREATE INDEX idx_leads_dnc
    ON leads(tenant_id)
    WHERE do_not_contact = TRUE AND deleted_at IS NULL;
