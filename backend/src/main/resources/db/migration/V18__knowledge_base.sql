-- M17: AI Knowledge Base & Sales Assist (RAG)

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Document metadata table (tenant-aware, soft-deletable)
CREATE TABLE kb_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    uploaded_by     UUID NOT NULL REFERENCES users(id),
    file_name       VARCHAR(500) NOT NULL,
    file_type       VARCHAR(20) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    file_url        VARCHAR(1000),
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    error_message   TEXT,
    total_chunks    INT DEFAULT 0,
    total_pages     INT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_kb_documents_tenant_project ON kb_documents(tenant_id, project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_kb_documents_status ON kb_documents(tenant_id, status) WHERE deleted_at IS NULL;

-- Chunk table with vector embedding (no soft-delete, recreated on reindex)
CREATE TABLE kb_chunks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id     UUID NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    chunk_index     INT NOT NULL,
    chunk_text      TEXT NOT NULL,
    page_number     INT,
    token_count     INT,
    embedding       vector(1536),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kb_chunks_document ON kb_chunks(document_id);
CREATE INDEX idx_kb_chunks_project ON kb_chunks(tenant_id, project_id);
CREATE INDEX idx_kb_chunks_embedding ON kb_chunks USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- Query log table (append-only, no soft-delete)
CREATE TABLE kb_query_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    project_id      UUID NOT NULL REFERENCES projects(id),
    user_id         UUID NOT NULL REFERENCES users(id),
    query_text      TEXT NOT NULL,
    answer_text     TEXT,
    source_chunks   JSONB,
    response_time_ms INT,
    feedback        VARCHAR(10),
    feedback_text   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kb_query_logs_project ON kb_query_logs(tenant_id, project_id, created_at DESC);
CREATE INDEX idx_kb_query_logs_user ON kb_query_logs(user_id, created_at DESC);
