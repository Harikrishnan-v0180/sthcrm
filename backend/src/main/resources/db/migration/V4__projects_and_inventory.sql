-- V4__projects_and_inventory.sql
-- M2: Projects & Inventory Management

-- ============================================================
-- PROJECTS
-- ============================================================
CREATE TABLE projects (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    name                VARCHAR(255) NOT NULL,
    code                VARCHAR(50) NOT NULL,
    rera_number         VARCHAR(100),
    address             TEXT,
    city                VARCHAR(100),
    state               VARCHAR(100),
    status              VARCHAR(30) NOT NULL DEFAULT 'planning'
                            CHECK (status IN ('planning', 'launched', 'construction',
                                              'ready_to_move', 'completed')),
    launch_date         DATE,
    possession_date     DATE,
    brochure_url        TEXT,
    master_plan_url     TEXT,
    price_per_sqft_min  BIGINT,
    price_per_sqft_max  BIGINT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE (tenant_id, code)
);

CREATE INDEX idx_projects_tenant ON projects (tenant_id);
CREATE INDEX idx_projects_status ON projects (status) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_deleted ON projects (deleted_at) WHERE deleted_at IS NULL;

-- ============================================================
-- TOWERS
-- ============================================================
CREATE TABLE towers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES projects(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    name            VARCHAR(255) NOT NULL,
    total_floors    INT,
    total_units     INT,
    status          VARCHAR(30) NOT NULL DEFAULT 'planning'
                        CHECK (status IN ('planning', 'launched', 'construction',
                                          'ready_to_move', 'completed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_towers_project ON towers (project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_towers_tenant ON towers (tenant_id);
CREATE INDEX idx_towers_deleted ON towers (deleted_at) WHERE deleted_at IS NULL;

-- ============================================================
-- UNITS
-- ============================================================
CREATE TABLE units (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id              UUID NOT NULL REFERENCES projects(id),
    tower_id                UUID REFERENCES towers(id),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    unit_number             VARCHAR(50) NOT NULL,
    floor                   INT,
    type                    VARCHAR(20) NOT NULL
                                CHECK (type IN ('1BHK', '2BHK', '3BHK', '4BHK', '5BHK',
                                                'STUDIO', 'DUPLEX', 'PENTHOUSE', 'VILLA',
                                                'PLOT', 'SHOP', 'OFFICE')),
    carpet_area_sqft        NUMERIC(10, 2),
    built_up_sqft           NUMERIC(10, 2),
    super_built_up_sqft     NUMERIC(10, 2),
    facing                  VARCHAR(20)
                                CHECK (facing IS NULL OR facing IN (
                                    'NORTH', 'SOUTH', 'EAST', 'WEST',
                                    'NORTH_EAST', 'NORTH_WEST',
                                    'SOUTH_EAST', 'SOUTH_WEST')),
    bhk_config              VARCHAR(50),
    base_price              BIGINT,
    current_price           BIGINT,
    price_breakdown_json    JSONB,
    status                  VARCHAR(20) NOT NULL DEFAULT 'available'
                                CHECK (status IN ('available', 'blocked', 'held',
                                                  'booked', 'registered', 'cancelled')),
    held_by_user_id         UUID REFERENCES users(id),
    held_until              TIMESTAMPTZ,
    held_for_lead_id        UUID,
    version                 INT NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_units_project ON units (project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_units_tower ON units (tower_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_units_tenant ON units (tenant_id);
CREATE INDEX idx_units_status ON units (status) WHERE deleted_at IS NULL;
CREATE INDEX idx_units_held_until ON units (held_until)
    WHERE status = 'held' AND held_until IS NOT NULL;
CREATE INDEX idx_units_deleted ON units (deleted_at) WHERE deleted_at IS NULL;

-- ============================================================
-- UNIT STATUS HISTORY
-- ============================================================
CREATE TABLE unit_status_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id         UUID NOT NULL REFERENCES units(id),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    from_status     VARCHAR(20) NOT NULL,
    to_status       VARCHAR(20) NOT NULL,
    changed_by      UUID REFERENCES users(id),
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    reason          TEXT
);

CREATE INDEX idx_unit_status_history_unit ON unit_status_history (unit_id, changed_at DESC);
CREATE INDEX idx_unit_status_history_tenant ON unit_status_history (tenant_id);

-- ============================================================
-- Add deferred FK from V3 user_project_access to projects
-- ============================================================
ALTER TABLE user_project_access
    ADD CONSTRAINT fk_user_project_access_project
    FOREIGN KEY (project_id) REFERENCES projects(id);
