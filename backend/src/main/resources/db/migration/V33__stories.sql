-- V33: Stories — internal team feed (Wins / Marketing / Training).
-- Posts are permanent; only the author can soft-delete (deleted_at IS NOT NULL).
-- Likes are idempotent (composite PK). Comments are a flat list, also soft-deleteable by author only.
-- deleted_at is required by BaseEntity's global soft-delete filter.

CREATE TYPE story_category AS ENUM ('wins', 'marketing', 'training');
CREATE TYPE story_media_type AS ENUM ('image', 'video');

CREATE TABLE stories (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id          UUID         NOT NULL REFERENCES tenants(id),
    author_user_id     UUID         NOT NULL REFERENCES users(id),
    category           story_category   NOT NULL,
    caption            TEXT,
    media_url          TEXT         NOT NULL,           -- s3://bucket/key for the raw video/image
    media_type         story_media_type NOT NULL,
    poster_url         TEXT,                            -- s3://bucket/key for the thumbnail (videos only)
    duration_seconds   INTEGER,                         -- videos only
    file_size_bytes    BIGINT,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at         TIMESTAMPTZ                       -- soft-delete; author-only enforced in service
);

CREATE INDEX idx_stories_tenant_created_at ON stories (tenant_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories_tenant_category   ON stories (tenant_id, category, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories_author            ON stories (author_user_id);

CREATE TABLE story_likes (
    story_id   UUID        NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id    UUID        NOT NULL REFERENCES users(id),
    tenant_id  UUID        NOT NULL REFERENCES tenants(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (story_id, user_id)
);

CREATE INDEX idx_story_likes_user ON story_likes (user_id, created_at DESC);

CREATE TABLE story_comments (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    story_id        UUID        NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    author_user_id  UUID        NOT NULL REFERENCES users(id),
    body            TEXT        NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_story_comments_story ON story_comments (story_id, created_at ASC) WHERE deleted_at IS NULL;
