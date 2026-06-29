-- ── Role-Play Session Builder ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS roleplay_builder_runs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL,
    employee_id         UUID NOT NULL,
    initiated_by        UUID NOT NULL,
    status              VARCHAR(40) NOT NULL DEFAULT 'ANALYSING',
    analysis_confidence DECIMAL(4,3),
    selected_project_id UUID,
    created_session_id  UUID,
    idempotency_key     VARCHAR(100),
    started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_builder_runs_idempotency
    ON roleplay_builder_runs (tenant_id, employee_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_builder_runs_employee
    ON roleplay_builder_runs (tenant_id, employee_id, created_at DESC);

CREATE TABLE IF NOT EXISTS roleplay_skill_snapshots (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    builder_run_id        UUID NOT NULL REFERENCES roleplay_builder_runs(id) ON DELETE CASCADE,
    skill_category        VARCHAR(40) NOT NULL,
    score                 DECIMAL(6,2) NOT NULL,
    confidence            DECIMAL(4,3) NOT NULL DEFAULT 1.0,
    source_count          INT NOT NULL DEFAULT 0,
    source_breakdown_json JSONB,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skill_snapshots_run
    ON roleplay_skill_snapshots (builder_run_id);

CREATE TABLE IF NOT EXISTS roleplay_detected_weaknesses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    builder_run_id  UUID NOT NULL REFERENCES roleplay_builder_runs(id) ON DELETE CASCADE,
    skill_category  VARCHAR(40) NOT NULL,
    priority        VARCHAR(20) NOT NULL,
    priority_score  DECIMAL(8,2) NOT NULL DEFAULT 0,
    skill_score     DECIMAL(6,2) NOT NULL,
    business_impact DECIMAL(4,3) NOT NULL DEFAULT 0.5,
    compliance_risk DECIMAL(4,3) NOT NULL DEFAULT 0.0,
    evidence_json   JSONB,
    rank            INT NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_detected_weaknesses_run
    ON roleplay_detected_weaknesses (builder_run_id, rank ASC);

CREATE TABLE IF NOT EXISTS roleplay_session_recommendations (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    builder_run_id            UUID NOT NULL REFERENCES roleplay_builder_runs(id) ON DELETE CASCADE,
    project_id                UUID,
    scenario_id               UUID,
    persona_id                UUID,
    scenario_name             VARCHAR(200),
    persona_name              VARCHAR(200),
    difficulty                VARCHAR(20) NOT NULL DEFAULT 'INTERMEDIATE',
    target_score              INT NOT NULL DEFAULT 75,
    required_compliance_score INT,
    duration_seconds          INT NOT NULL DEFAULT 600,
    language_code             VARCHAR(10) NOT NULL DEFAULT 'en-IN',
    avatar_gender             VARCHAR(10) NOT NULL DEFAULT 'MALE',
    tts_voice                 VARCHAR(50),
    conversation_start_mode   VARCHAR(20) NOT NULL DEFAULT 'AI_STARTS',
    focus_areas_json          JSONB,
    expected_objections_json  JSONB,
    success_criteria_json     JSONB,
    primary_weakness_category VARCHAR(40),
    explanation_json          JSONB,
    preview_json              JSONB,
    recommendation_status     VARCHAR(20) NOT NULL DEFAULT 'READY',
    modified_by               UUID,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_recommendations_run
    ON roleplay_session_recommendations (builder_run_id);

CREATE TABLE IF NOT EXISTS roleplay_recommendation_evidence (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recommendation_id UUID NOT NULL REFERENCES roleplay_session_recommendations(id) ON DELETE CASCADE,
    source_type       VARCHAR(40) NOT NULL,
    skill_category    VARCHAR(40),
    evidence_summary  TEXT NOT NULL,
    impact            VARCHAR(20),
    occurred_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recommendation_evidence_rec
    ON roleplay_recommendation_evidence (recommendation_id);
