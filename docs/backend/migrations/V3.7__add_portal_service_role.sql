-- V3.7 — Portal service account role
-- IMPORTANT: Only run this if UserRole is stored as a PostgreSQL ENUM type.
-- If roles are VARCHAR in your schema, skip this migration and just add
-- 'PORTAL_SERVICE' to the Java UserRole enum directly.

DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'PORTAL_SERVICE';
EXCEPTION WHEN duplicate_object THEN
    NULL;  -- already exists, ignore
END $$;

COMMENT ON TYPE user_role IS 'PORTAL_SERVICE: read-only service account for the customer portal proxy. Can only access GET /projects/* endpoints.';
