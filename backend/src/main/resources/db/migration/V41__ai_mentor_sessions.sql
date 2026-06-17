-- ChatGPT-style persisted chat sessions for the AI Mentor.
-- Each user has their own sessions; nobody else can see another user's threads
-- (enforced in service via WHERE user_id = currentUserId).

CREATE TABLE ai_mentor_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id),
  user_id     UUID NOT NULL REFERENCES users(id),
  title       VARCHAR(180) NOT NULL DEFAULT 'New chat',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_mentor_sessions_user ON ai_mentor_sessions(user_id, updated_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_mentor_sessions_tenant ON ai_mentor_sessions(tenant_id);

CREATE TABLE ai_mentor_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  session_id      UUID NOT NULL REFERENCES ai_mentor_sessions(id),
  role            VARCHAR(20) NOT NULL,             -- 'user' | 'assistant'
  content         TEXT NOT NULL,
  tool_calls_json JSONB,                            -- serialized MentorToolCall[]
  model           VARCHAR(80),
  turns           INTEGER,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mentor_messages_session ON ai_mentor_messages(session_id, created_at);
