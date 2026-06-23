-- AI Role-Play Mentor: sessions, turns, evaluations, scenarios, personas
-- Next migration: V49 (last existing: V48)

-- ── Scenarios (seeded in V51) ───────────────────────────────────────────────

CREATE TABLE roleplay_scenarios (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID REFERENCES tenants(id),          -- NULL = system-wide default
  name         VARCHAR(120) NOT NULL,
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rp_scenarios_tenant ON roleplay_scenarios(tenant_id);

-- ── Personas (seeded in V51) ────────────────────────────────────────────────

CREATE TABLE roleplay_personas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID REFERENCES tenants(id),          -- NULL = system-wide default
  name         VARCHAR(120) NOT NULL,
  description  TEXT,
  traits       TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rp_personas_tenant ON roleplay_personas(tenant_id);

-- ── Sessions ────────────────────────────────────────────────────────────────

CREATE TABLE roleplay_sessions (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  UUID NOT NULL REFERENCES tenants(id),
  employee_id                UUID NOT NULL REFERENCES users(id),
  project_id                 UUID NOT NULL REFERENCES projects(id),
  scenario_id                UUID NOT NULL REFERENCES roleplay_scenarios(id),
  persona_id                 UUID NOT NULL REFERENCES roleplay_personas(id),
  difficulty                 VARCHAR(20)  NOT NULL DEFAULT 'INTERMEDIATE',
  language_code              VARCHAR(10)  NOT NULL DEFAULT 'en-IN',
  avatar_gender              VARCHAR(10)  NOT NULL DEFAULT 'MALE',
  avatar_asset_key           VARCHAR(120),
  conversation_start_mode    VARCHAR(20)  NOT NULL DEFAULT 'AI_STARTS',
  maximum_duration_seconds   INTEGER      NOT NULL DEFAULT 1800,
  status                     VARCHAR(30)  NOT NULL DEFAULT 'CREATED',
  started_at                 TIMESTAMPTZ,
  completed_at               TIMESTAMPTZ,
  evaluation_status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
  created_at                 TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at                 TIMESTAMPTZ
);

CREATE INDEX idx_rp_sessions_employee    ON roleplay_sessions(employee_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_rp_sessions_tenant      ON roleplay_sessions(tenant_id, created_at DESC)   WHERE deleted_at IS NULL;
CREATE INDEX idx_rp_sessions_project     ON roleplay_sessions(project_id)                   WHERE deleted_at IS NULL;
CREATE INDEX idx_rp_sessions_status      ON roleplay_sessions(status)                       WHERE deleted_at IS NULL;

-- ── Turns ───────────────────────────────────────────────────────────────────

CREATE TABLE roleplay_turns (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id),
  session_id       UUID NOT NULL REFERENCES roleplay_sessions(id),
  sequence_number  INTEGER NOT NULL,
  speaker          VARCHAR(10) NOT NULL,   -- 'EMPLOYEE' | 'CUSTOMER'
  text             TEXT NOT NULL,
  language_code    VARCHAR(10),
  idempotency_key  VARCHAR(64),
  provider_item_id VARCHAR(120),
  customer_emotion VARCHAR(30),
  intent_level     VARCHAR(20),
  objection_type   VARCHAR(40),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_rp_turn_seq    UNIQUE (session_id, sequence_number),
  CONSTRAINT uq_rp_turn_idem   UNIQUE (session_id, idempotency_key)
);

CREATE INDEX idx_rp_turns_session ON roleplay_turns(session_id, sequence_number);
CREATE INDEX idx_rp_turns_tenant  ON roleplay_turns(tenant_id);

-- ── Evaluations ─────────────────────────────────────────────────────────────

CREATE TABLE roleplay_evaluations (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES tenants(id),
  session_id          UUID NOT NULL REFERENCES roleplay_sessions(id) UNIQUE,
  overall_score       INTEGER,
  performance_band    VARCHAR(20),
  summary             TEXT,
  primary_strength    TEXT,
  primary_improvement TEXT,
  compliance_status   VARCHAR(10) DEFAULT 'PASS',
  strengths_json      JSONB,
  improvements_json   JSONB,
  missed_questions_json   JSONB,
  incorrect_statements_json JSONB,
  better_responses_json    JSONB,
  model_version       VARCHAR(80),
  prompt_version      VARCHAR(20),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rp_eval_session ON roleplay_evaluations(session_id);
CREATE INDEX idx_rp_eval_tenant  ON roleplay_evaluations(tenant_id, created_at DESC);

-- ── Category scores ─────────────────────────────────────────────────────────

CREATE TABLE roleplay_category_scores (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES tenants(id),
  evaluation_id  UUID NOT NULL REFERENCES roleplay_evaluations(id),
  session_id     UUID NOT NULL REFERENCES roleplay_sessions(id),
  category       VARCHAR(40) NOT NULL,
  score          INTEGER NOT NULL,
  label          VARCHAR(20),
  feedback       TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rp_cat_eval    ON roleplay_category_scores(evaluation_id);
CREATE INDEX idx_rp_cat_session ON roleplay_category_scores(session_id);
CREATE INDEX idx_rp_cat_tenant  ON roleplay_category_scores(tenant_id);
