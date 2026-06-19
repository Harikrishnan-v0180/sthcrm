-- V49 — Add PORTAL_SERVICE to the role check constraint.
-- The portal Next.js proxy authenticates with a long-lived service JWT
-- issued to a PORTAL_SERVICE user. It only calls GET /projects/* endpoints.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE users
    ADD CONSTRAINT users_role_check CHECK (role IN (
        'SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER',
        'TEAM_LEAD', 'SALES_EXECUTIVE', 'CP_MANAGER',
        'TELE_CALLER', 'AUDITOR', 'PORTAL_SERVICE'
    ));
