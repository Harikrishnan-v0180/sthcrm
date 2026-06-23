-- Evaluation schema v2: evidence-based scoring, new tables, wiped placeholder data

-- Wipe all heuristic/mock evaluation data
DELETE FROM roleplay_category_scores;
DELETE FROM roleplay_evaluations;

-- Sessions that were COMPLETED with the old scoring need re-evaluation
UPDATE roleplay_sessions
SET evaluation_status = 'QUEUED'
WHERE status = 'COMPLETED' AND evaluation_status = 'PENDING';

-- ── Extend column sizes for new enum values ──────────────────────────────────
ALTER TABLE roleplay_evaluations
  ALTER COLUMN performance_band TYPE VARCHAR(30),
  ALTER COLUMN compliance_status TYPE VARCHAR(25);

-- ── Add cascade on category_scores → evaluations (enables single delete cascade) ──
ALTER TABLE roleplay_category_scores
  DROP CONSTRAINT IF EXISTS roleplay_category_scores_evaluation_id_fkey,
  ADD CONSTRAINT roleplay_category_scores_evaluation_id_fkey
      FOREIGN KEY (evaluation_id) REFERENCES roleplay_evaluations(id) ON DELETE CASCADE;

-- ── New columns on roleplay_evaluations ──────────────────────────────────────
ALTER TABLE roleplay_evaluations
  ADD COLUMN IF NOT EXISTS rubric_score                     INTEGER,
  ADD COLUMN IF NOT EXISTS score_adjustment_reason          TEXT,
  ADD COLUMN IF NOT EXISTS failure_code                     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS model_name                       VARCHAR(120),
  ADD COLUMN IF NOT EXISTS evaluated_at                     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at                       TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS qualification_analysis_json      JSONB,
  ADD COLUMN IF NOT EXISTS project_knowledge_analysis_json  JSONB,
  ADD COLUMN IF NOT EXISTS objection_analysis_json          JSONB,
  ADD COLUMN IF NOT EXISTS metrics_json                     JSONB,
  ADD COLUMN IF NOT EXISTS next_practice_json               JSONB;

-- ── New columns on roleplay_category_scores ───────────────────────────────────
ALTER TABLE roleplay_category_scores
  ADD COLUMN IF NOT EXISTS maximum_score    INTEGER,
  ADD COLUMN IF NOT EXISTS strengths_json   JSONB,
  ADD COLUMN IF NOT EXISTS improvements_json JSONB;

-- ── New table: transcript evidence items per category score ──────────────────
CREATE TABLE IF NOT EXISTS roleplay_evidence (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID        NOT NULL REFERENCES tenants(id),
  category_score_id UUID        NOT NULL REFERENCES roleplay_category_scores(id) ON DELETE CASCADE,
  turn_id           UUID,
  sequence_number   INTEGER,
  speaker           VARCHAR(10),
  excerpt           TEXT,
  observation       TEXT        NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rp_evidence_score  ON roleplay_evidence(category_score_id);
CREATE INDEX IF NOT EXISTS idx_rp_evidence_tenant ON roleplay_evidence(tenant_id);

-- ── New table: compliance warnings ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roleplay_compliance_warning (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID        NOT NULL REFERENCES tenants(id),
  evaluation_id   UUID        NOT NULL REFERENCES roleplay_evaluations(id) ON DELETE CASCADE,
  severity        VARCHAR(20) NOT NULL DEFAULT 'WARNING',
  description     TEXT        NOT NULL,
  turn_id         UUID,
  sequence_number INTEGER,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rp_compliance_eval   ON roleplay_compliance_warning(evaluation_id);
CREATE INDEX IF NOT EXISTS idx_rp_compliance_tenant ON roleplay_compliance_warning(tenant_id);

-- ── New table: recommended improved responses ─────────────────────────────────
CREATE TABLE IF NOT EXISTS roleplay_recommended_response (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID        NOT NULL REFERENCES tenants(id),
  evaluation_id        UUID        NOT NULL REFERENCES roleplay_evaluations(id) ON DELETE CASCADE,
  turn_sequence        INTEGER     NOT NULL,
  employee_response    TEXT,
  recommended_response TEXT        NOT NULL,
  reason               TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rp_rec_resp_eval   ON roleplay_recommended_response(evaluation_id);
CREATE INDEX IF NOT EXISTS idx_rp_rec_resp_tenant ON roleplay_recommended_response(tenant_id);

-- ── RLS for new tables (mirrors V50 pattern) ──────────────────────────────────
ALTER TABLE roleplay_evidence              ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_compliance_warning    ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_recommended_response  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rp_evidence_tenant   ON roleplay_evidence;
DROP POLICY IF EXISTS rp_compliance_tenant ON roleplay_compliance_warning;
DROP POLICY IF EXISTS rp_recommended_tenant ON roleplay_recommended_response;

CREATE POLICY rp_evidence_tenant ON roleplay_evidence
  USING (tenant_id = app_current_tenant());

CREATE POLICY rp_compliance_tenant ON roleplay_compliance_warning
  USING (tenant_id = app_current_tenant());

CREATE POLICY rp_recommended_tenant ON roleplay_recommended_response
  USING (tenant_id = app_current_tenant());
