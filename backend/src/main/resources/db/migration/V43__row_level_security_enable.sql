-- V43__row_level_security_enable.sql
-- Phase 2b of the RLS rollout: enable Postgres row-level security on every
-- tenant-scoped table and add a tenant_isolation policy that matches
-- tenant_id against the session GUC `app.current_tenant`. Operations
-- requiring cross-tenant access (auth, webhooks, scheduled jobs, Flyway)
-- run with `app.bypass_rls=on` via the @SystemBoundary aspect and
-- FlywayMigrationStrategy — see V42 for the helper functions and
-- backend/src/main/java/in/thebotcompany/sthcrm/common/tenant/* for the app
-- side.
--
-- ROLLBACK PROCEDURE (manual, if production breaks):
--   psql ... -c "DO \$\$ DECLARE t text; BEGIN FOR t IN
--     SELECT tablename FROM pg_tables WHERE schemaname = 'public'
--     LOOP EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
--          EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
--     END LOOP; END \$\$;"
-- Then write a follow-up migration so Flyway's checksum stays sane.

DO $$
DECLARE
  t text;
  tenant_tables text[] := ARRAY[
    'achievement_thresholds',
    'ai_mentor_messages',
    'ai_mentor_sessions',
    'audit_log',
    'call_ai_analyses',
    'call_logs',
    'call_transcripts',
    'campaigns',
    'channel_partners',
    'cp_commission_structures',
    'cp_commissions',
    'email_templates',
    'emails',
    'executive_achievements',
    'executive_streaks',
    'kb_chunks',
    'kb_documents',
    'kb_query_logs',
    'lead_assignment_history',
    'lead_display_id_sequences',
    'lead_notes',
    'lead_scores',
    'lead_sources',
    'lead_stage_history',
    'leaderboard_configs',
    'leaderboard_entries',
    'leads',
    'loss_reasons',
    'morning_briefs',
    'notification_preferences',
    'notifications',
    'partner_api_keys',
    'pipeline_stages',
    'projects',
    'recognition_posts',
    'site_visits',
    'stories',
    'story_comments',
    'story_likes',
    'streak_quotas',
    'tasks',
    'teams',
    'test_items',
    'towers',
    'unit_status_history',
    'units',
    'users',
    'whatsapp_broadcasts',
    'whatsapp_campaigns',
    'whatsapp_messages',
    'whatsapp_templates',
    'workflow_rules'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    -- FORCE applies the policy even to the table owner (Flyway runs as owner).
    -- The owner gets in via app_bypass_rls() like everyone else.
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I '
      'USING (app_bypass_rls() OR tenant_id = app_current_tenant()) '
      'WITH CHECK (app_bypass_rls() OR tenant_id = app_current_tenant())',
      t
    );
  END LOOP;
END $$;

-- The `tenants` table has no tenant_id (it IS the tenant). Match by id
-- instead so a request only sees its own tenant row.
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants
  USING (app_bypass_rls() OR id = app_current_tenant())
  WITH CHECK (app_bypass_rls() OR id = app_current_tenant());
