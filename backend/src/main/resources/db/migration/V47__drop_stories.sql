-- V47: drop the Stories module (internal team feed).
--
-- The Stories module was always listed as anti-scope for v1 (CLAUDE.md
-- "What NOT to Build"), but a v0.5 spike left tables + service code in
-- the tree. This migration aligns the schema with the PRD by dropping
-- the three tables and the two enum types V33 added.
--
-- CASCADE handles the V43 RLS policies (tenant_isolation on each table)
-- and any orphan notifications referencing entity_type='story' stay in
-- notifications but become harmless: the mobile + web clients no longer
-- have a Story screen to route to, and the inbox renders them as a
-- plain row with no deep-link.

DROP TABLE IF EXISTS story_comments CASCADE;
DROP TABLE IF EXISTS story_likes    CASCADE;
DROP TABLE IF EXISTS stories        CASCADE;

DROP TYPE IF EXISTS story_media_type;
DROP TYPE IF EXISTS story_category;
