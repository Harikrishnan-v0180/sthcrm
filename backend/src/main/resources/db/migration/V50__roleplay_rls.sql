-- RLS policies for roleplay tables (mirrors V42/V43 pattern)

ALTER TABLE roleplay_sessions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_turns           ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_evaluations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_category_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_scenarios       ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_personas        ENABLE ROW LEVEL SECURITY;

-- Sessions: tenant-scoped
CREATE POLICY rp_sessions_tenant ON roleplay_sessions
  USING (tenant_id = app_current_tenant());

-- Turns: tenant-scoped
CREATE POLICY rp_turns_tenant ON roleplay_turns
  USING (tenant_id = app_current_tenant());

-- Evaluations: tenant-scoped
CREATE POLICY rp_eval_tenant ON roleplay_evaluations
  USING (tenant_id = app_current_tenant());

-- Category scores: tenant-scoped
CREATE POLICY rp_cat_tenant ON roleplay_category_scores
  USING (tenant_id = app_current_tenant());

-- Scenarios: own tenant rows OR system defaults (tenant_id IS NULL)
CREATE POLICY rp_scenarios_tenant ON roleplay_scenarios
  USING (tenant_id IS NULL OR tenant_id = app_current_tenant());

-- Personas: own tenant rows OR system defaults (tenant_id IS NULL)
CREATE POLICY rp_personas_tenant ON roleplay_personas
  USING (tenant_id IS NULL OR tenant_id = app_current_tenant());
