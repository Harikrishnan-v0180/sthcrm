-- M15: Call Transcription + AI Analysis

ALTER TABLE call_logs ADD COLUMN transcription_status VARCHAR(20) DEFAULT 'none';
ALTER TABLE call_logs ADD COLUMN transcription_retry_count INT DEFAULT 0;

CREATE TABLE call_transcripts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    call_log_id             UUID NOT NULL REFERENCES call_logs(id),
    transcript_text         TEXT NOT NULL,
    language_detected       VARCHAR(20),
    confidence_score        NUMERIC(5,4),
    speaker_segments_json   JSONB,
    stt_provider            VARCHAR(30) NOT NULL DEFAULT 'mock',
    stt_duration_seconds    INT,
    stt_cost_paise          INT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_call_transcripts_call_log ON call_transcripts(call_log_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_call_transcripts_tenant ON call_transcripts(tenant_id) WHERE deleted_at IS NULL;

CREATE TABLE call_ai_analyses (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    call_log_id             UUID NOT NULL REFERENCES call_logs(id),
    transcript_id           UUID NOT NULL REFERENCES call_transcripts(id),
    summary_text            TEXT NOT NULL,
    customer_intent         VARCHAR(30),
    key_questions           JSONB,
    key_objections          JSONB,
    agreed_next_steps       JSONB,
    suggested_disposition   VARCHAR(30),
    suggested_next_action   TEXT,
    quality_score           INT,
    quality_breakdown_json  JSONB,
    llm_provider            VARCHAR(30) NOT NULL DEFAULT 'mock',
    llm_model               VARCHAR(50),
    llm_cost_paise          INT,
    edited_by_user_id       UUID REFERENCES users(id),
    edited_at               TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_call_ai_analyses_call_log ON call_ai_analyses(call_log_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_call_ai_analyses_tenant ON call_ai_analyses(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_call_ai_analyses_quality ON call_ai_analyses(tenant_id, quality_score) WHERE deleted_at IS NULL;
