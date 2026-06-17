-- V42__row_level_security.sql
-- Phase 1 of the RLS rollout: install the session helpers that every policy
-- will use, but do NOT enable RLS on any table yet. This lets the application
-- start setting `app.current_tenant` / `app.bypass_rls` GUCs on every pooled
-- connection (TenantAwareDataSource) ahead of policy enforcement — the GUCs
-- are no-ops until a follow-up migration adds policies, so this migration
-- cannot break existing queries.
--
-- A future migration (V43+) will enable RLS table-by-table and create the
-- tenant_isolation policy on each one, once we have verified that every
-- cross-tenant code path (auth, webhooks, background jobs) wraps its DB
-- access with SystemContext.runAsSystem.

-- Returns the current tenant ID set by the app, or NULL if not set.
CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.current_tenant', true), '')::uuid
$$;

-- Returns true when the session is in RLS-bypass mode (migrations + jobs).
CREATE OR REPLACE FUNCTION app_bypass_rls() RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT coalesce(current_setting('app.bypass_rls', true), '') = 'on'
$$;

COMMENT ON FUNCTION app_current_tenant() IS
  'Tenant scope for the current Postgres session. Set per pooled connection '
  'by Spring''s TenantAwareDataSource from the request''s JWT claim.';

COMMENT ON FUNCTION app_bypass_rls() IS
  'When true, RLS policies should treat the session as system-level. Set by '
  'TenantAwareDataSource while SystemContext.runAsSystem is active.';
