-- Phase G6: project-scoped Sales Knowledge structured data.
--
-- Admins fill out a 10-section questionnaire per project (project details,
-- customer profile, sales process, FAQs, objections, site-visit conversion,
-- competitors, WhatsApp templates, AI Mentor behavior, training-material
-- status). The AI Mentor reads this when a trainee asks project-specific
-- questions, giving fast structured answers without a KB roundtrip.
--
-- Stored as JSONB so the schema can evolve without migrations as we add
-- per-question sub-fields later.

ALTER TABLE projects
    ADD COLUMN sales_knowledge JSONB,
    ADD COLUMN sales_knowledge_updated_at TIMESTAMPTZ,
    ADD COLUMN sales_knowledge_updated_by_user_id UUID;
