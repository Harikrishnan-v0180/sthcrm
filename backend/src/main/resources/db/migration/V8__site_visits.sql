-- ============================================================
-- V8: Site visits and visit reminders
-- ============================================================

-- 1. Site visits
CREATE TABLE site_visits (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID        NOT NULL REFERENCES tenants(id),
    lead_id                     UUID        NOT NULL REFERENCES leads(id),
    project_id                  UUID        NOT NULL REFERENCES projects(id),
    scheduled_at                TIMESTAMPTZ NOT NULL,
    duration_minutes            INT         NOT NULL DEFAULT 60,
    assigned_executive_user_id  UUID        NOT NULL REFERENCES users(id),
    assisting_user_ids          UUID[],
    transport_required          BOOLEAN     NOT NULL DEFAULT FALSE,
    pickup_location             TEXT,
    pickup_time                 TIMESTAMPTZ,
    status                      VARCHAR(20) NOT NULL DEFAULT 'scheduled'
                                CHECK (status IN ('scheduled','confirmed','done','no_show','cancelled','rescheduled')),
    attendees_expected          INT,
    attendees_actual            INT,
    units_shown                 UUID[],
    customer_feedback_text      TEXT,
    customer_rating             INT         CHECK (customer_rating BETWEEN 1 AND 5),
    internal_notes              TEXT,
    outcome                     VARCHAR(30) CHECK (outcome IN ('booked','negotiation','not_interested','will_revisit','undecided')),
    next_action                 TEXT,
    next_action_date            DATE,
    completed_at                TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_site_visits_tenant_scheduled ON site_visits(tenant_id, scheduled_at);
CREATE INDEX idx_site_visits_lead             ON site_visits(lead_id);
CREATE INDEX idx_site_visits_executive        ON site_visits(assigned_executive_user_id, scheduled_at);

-- 2. Site visit reminders
CREATE TABLE site_visit_reminders (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    site_visit_id   UUID        NOT NULL REFERENCES site_visits(id),
    recipient_type  VARCHAR(20) NOT NULL CHECK (recipient_type IN ('customer','executive')),
    channel         VARCHAR(20) NOT NULL CHECK (channel IN ('sms','whatsapp','push')),
    scheduled_at    TIMESTAMPTZ NOT NULL,
    sent_at         TIMESTAMPTZ,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_visit_reminders_status ON site_visit_reminders(status, scheduled_at);
