-- AI Coach Debrief: post-session coaching conversations
-- ======================================================
-- Three tables: debrief session, debrief turns, retry attempts.

CREATE TABLE IF NOT EXISTS coach_debrief_sessions (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID        NOT NULL,
    roleplay_session_id     UUID        NOT NULL REFERENCES roleplay_sessions(id),
    employee_id             UUID        NOT NULL,
    status                  VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    selected_weak_turn_id   UUID,
    language_code           VARCHAR(10) NOT NULL DEFAULT 'en-IN',
    started_at              TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (roleplay_session_id)
);

CREATE TABLE IF NOT EXISTS coach_debrief_turns (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID        NOT NULL,
    debrief_session_id          UUID        NOT NULL REFERENCES coach_debrief_sessions(id) ON DELETE CASCADE,
    speaker                     VARCHAR(10) NOT NULL,
    turn_type                   VARCHAR(30) NOT NULL,
    text                        TEXT        NOT NULL,
    related_roleplay_turn_id    UUID,
    sequence_number             INT         NOT NULL,
    idempotency_key             VARCHAR(64),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (debrief_session_id, sequence_number),
    UNIQUE (debrief_session_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coach_retry_attempts (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID        NOT NULL,
    debrief_session_id          UUID        NOT NULL REFERENCES coach_debrief_sessions(id) ON DELETE CASCADE,
    original_roleplay_turn_id   UUID        NOT NULL,
    original_response           TEXT        NOT NULL,
    improved_response           TEXT        NOT NULL,
    original_score              INT         NOT NULL,
    new_score                   INT         NOT NULL,
    improvement                 INT         NOT NULL,
    improved_areas_json         JSONB,
    remaining_issues_json       JSONB,
    coach_feedback              TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coach_debrief_tenant_employee
    ON coach_debrief_sessions (tenant_id, employee_id);

CREATE INDEX IF NOT EXISTS idx_coach_debrief_roleplay_session
    ON coach_debrief_sessions (roleplay_session_id);

CREATE INDEX IF NOT EXISTS idx_coach_turns_debrief_seq
    ON coach_debrief_turns (debrief_session_id, sequence_number);

CREATE INDEX IF NOT EXISTS idx_coach_retry_debrief
    ON coach_retry_attempts (debrief_session_id);
