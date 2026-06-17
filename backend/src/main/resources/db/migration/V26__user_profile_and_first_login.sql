-- V26__user_profile_and_first_login.sql
-- Extend users with profile fields and first-login password change flow.
-- Phone becomes the primary login identifier; email becomes optional and is
-- collected (along with the rest of the profile) by the user on first login.

-- Profile fields
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS address           VARCHAR(500),
    ADD COLUMN IF NOT EXISTS date_of_birth     DATE,
    ADD COLUMN IF NOT EXISTS gender            VARCHAR(20)
        CHECK (gender IS NULL OR gender IN ('male', 'female', 'other', 'prefer_not_to_say')),
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS temp_password_issued_at TIMESTAMPTZ;

-- Email becomes optional (phone is the primary login identifier going forward).
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Existing rows already have unique emails. The existing UNIQUE(tenant_id, email)
-- constraint continues to enforce uniqueness when email is set; NULLs are
-- treated as distinct in Postgres, so multiple users with NULL email are allowed.

-- Phone must be unique per tenant (when set) so it can be used as the login key.
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_tenant_phone_active
    ON users (tenant_id, phone)
    WHERE phone IS NOT NULL AND deleted_at IS NULL;
