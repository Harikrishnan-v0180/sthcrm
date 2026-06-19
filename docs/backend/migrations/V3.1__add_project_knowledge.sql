-- V3.1 — Project knowledge JSON blob for customer portal
-- Skip if your existing SalesKnowledge table already covers this.

CREATE TABLE IF NOT EXISTS project_knowledge (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id     UUID NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    knowledge_json TEXT,                    -- free-form JSON: amenities, gallery, panoramas, contact info
    updated_at     TIMESTAMPTZ DEFAULT NOW(),
    updated_by     UUID REFERENCES users(id)
);

COMMENT ON TABLE  project_knowledge                IS 'Free-form JSON knowledge blob per project — read by customer portal and Mentor AI.';
COMMENT ON COLUMN project_knowledge.knowledge_json IS 'JSON string. Schema: { amenities, highlights, gallery, panoramas, droneImageUrl, videoUrl, portalDescription, contactPhone, contactWhatsApp }';
