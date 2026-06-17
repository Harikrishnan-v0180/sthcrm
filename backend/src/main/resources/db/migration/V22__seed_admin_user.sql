-- V22__seed_admin_user.sql
-- Seed default users for development/testing
-- All passwords: password123

-- Admin user
INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, role, status)
VALUES (
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000001',
    'admin@sth.in',
    '+919876543210',
    '$2a$10$wPj0.m4jgzX9Ic5/wrd5cu7PxNfzMWUThe2o2siqrTM6n3UvfQuPO',
    'Admin User',
    'SUPER_ADMIN',
    'active'
)
ON CONFLICT (tenant_id, email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Sales executive
INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, role, status)
VALUES (
    '00000000-0000-0000-0000-000000000011',
    '00000000-0000-0000-0000-000000000001',
    'exec@sth.in',
    '+919876543211',
    '$2a$10$wPj0.m4jgzX9Ic5/wrd5cu7PxNfzMWUThe2o2siqrTM6n3UvfQuPO',
    'Ravi Kumar',
    'SALES_EXECUTIVE',
    'active'
)
ON CONFLICT (tenant_id, email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Sales manager
INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, role, status)
VALUES (
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-000000000001',
    'manager@sth.in',
    '+919876543212',
    '$2a$10$wPj0.m4jgzX9Ic5/wrd5cu7PxNfzMWUThe2o2siqrTM6n3UvfQuPO',
    'Priya Sharma',
    'SALES_MANAGER',
    'active'
)
ON CONFLICT (tenant_id, email) DO UPDATE SET password_hash = EXCLUDED.password_hash;
