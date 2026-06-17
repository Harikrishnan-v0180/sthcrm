-- V3__users_and_teams.sql
-- M1: Authentication & User Management

-- ============================================================
-- TEAMS
-- ============================================================
CREATE TABLE teams (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    name            VARCHAR(255) NOT NULL,
    manager_user_id UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_teams_tenant ON teams (tenant_id);

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    email                   VARCHAR(255) NOT NULL,
    phone                   VARCHAR(20),
    password_hash           VARCHAR(255) NOT NULL,
    full_name               VARCHAR(255) NOT NULL,
    role                    VARCHAR(30) NOT NULL
                                CHECK (role IN (
                                    'SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER',
                                    'TEAM_LEAD', 'SALES_EXECUTIVE', 'CP_MANAGER',
                                    'TELE_CALLER', 'AUDITOR'
                                )),
    team_id                 UUID REFERENCES teams(id),
    reporting_manager_id    UUID REFERENCES users(id),
    status                  VARCHAR(20) NOT NULL DEFAULT 'active'
                                CHECK (status IN ('active', 'inactive', 'suspended')),
    last_login_at           TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE (tenant_id, email)
);

CREATE INDEX idx_users_tenant ON users (tenant_id);
CREATE INDEX idx_users_email ON users (tenant_id, email);
CREATE INDEX idx_users_phone ON users (tenant_id, phone);
CREATE INDEX idx_users_team ON users (team_id);
CREATE INDEX idx_users_status ON users (status) WHERE deleted_at IS NULL;

-- Add FK for teams.manager_user_id now that users table exists
ALTER TABLE teams ADD CONSTRAINT fk_teams_manager
    FOREIGN KEY (manager_user_id) REFERENCES users(id);

-- ============================================================
-- USER PROJECT ACCESS
-- ============================================================
CREATE TABLE user_project_access (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id),
    project_id      UUID NOT NULL,
    access_level    VARCHAR(20) NOT NULL DEFAULT 'standard'
                        CHECK (access_level IN ('standard', 'admin', 'readonly')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, project_id)
);

CREATE INDEX idx_user_project_access_user ON user_project_access (user_id);

-- ============================================================
-- LOGIN HISTORY
-- ============================================================
CREATE TABLE login_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id),
    login_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_address      VARCHAR(45),
    user_agent      TEXT,
    success         BOOLEAN NOT NULL,
    failure_reason  VARCHAR(100)
);

CREATE INDEX idx_login_history_user ON login_history (user_id, login_at DESC);
