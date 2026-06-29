-- Analytics indexes for Role-Play dashboard queries.
-- Added to accelerate session count, trend, and leaderboard aggregations.

-- Speeds up completed-session count and participant count by tenant + date range
CREATE INDEX IF NOT EXISTS idx_rp_sessions_tenant_status_created
    ON roleplay_sessions (tenant_id, status, created_at)
    WHERE deleted_at IS NULL;

-- Speeds up employee-scoped analytics
CREATE INDEX IF NOT EXISTS idx_rp_sessions_tenant_employee_created
    ON roleplay_sessions (tenant_id, employee_id, created_at)
    WHERE deleted_at IS NULL;

-- Speeds up project-scoped analytics
CREATE INDEX IF NOT EXISTS idx_rp_sessions_tenant_project_created
    ON roleplay_sessions (tenant_id, project_id, created_at)
    WHERE deleted_at IS NULL;

-- Speeds up evaluation join and overall_score lookups
CREATE INDEX IF NOT EXISTS idx_rp_evaluations_session_score
    ON roleplay_evaluations (session_id, overall_score)
    WHERE overall_score IS NOT NULL;

-- Speeds up performance band distribution query
CREATE INDEX IF NOT EXISTS idx_rp_evaluations_session_band
    ON roleplay_evaluations (session_id, performance_band)
    WHERE performance_band IS NOT NULL;

-- Speeds up category score aggregation
CREATE INDEX IF NOT EXISTS idx_rp_category_scores_session_category
    ON roleplay_category_scores (session_id, category);
