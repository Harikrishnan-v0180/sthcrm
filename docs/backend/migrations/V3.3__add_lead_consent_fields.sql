-- V3.3 — DPDPA 2023: consent fields on leads

ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS consent_given     BOOLEAN     DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_channel   VARCHAR(50);

COMMENT ON COLUMN leads.consent_given     IS 'Whether data processing consent was explicitly obtained from this lead.';
COMMENT ON COLUMN leads.consent_timestamp IS 'UTC timestamp when consent was recorded.';
COMMENT ON COLUMN leads.consent_channel   IS 'How consent was collected: WEB_FORM | IMPORT | MANUAL | API';
