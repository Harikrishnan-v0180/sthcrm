-- V3.2 — Source tag on lead notes (MOM, Speed AI, System vs Manual)

ALTER TABLE lead_notes
    ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'MANUAL';

COMMENT ON COLUMN lead_notes.source IS 'How this note was created: MANUAL | MOM | SPEED_AI | SYSTEM';
