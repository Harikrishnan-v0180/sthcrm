-- V60__seed_demo_all_modules.sql
-- FOUNDER DEMO SEED — populates every module with realistic STH data
-- Speed AI will surface this as intelligent voice dashboards
-- Numbers are realistic for a 2-tower, 120-unit Hyderabad mid-market project
-- ============================================================
-- tenant:   00000000-0000-0000-0000-000000000001
-- project1: 00000000-0000-0000-0000-000000000100  (Sri Tirumala Heights, Gachibowli)
-- project2: 00000000-0000-0000-0000-000000000101  (STH Green Valley, Narsingi)
-- tower A:  00000000-0000-0000-0000-000000000200
-- tower B:  00000000-0000-0000-0000-000000000201
-- exec:     00000000-0000-0000-0000-000000000011  (Ravi Kumar)
-- exec2:    00000000-0000-0000-0000-000000000013  (Amit Patel)
-- manager:  00000000-0000-0000-0000-000000000012  (Priya Sharma)
-- cp1:      00000000-0000-0000-0000-000000005001  (Sai Realty Advisors)
-- ============================================================

-- ── 0. GREEN VALLEY TOWER (required before GV units) ────────────────────────
INSERT INTO towers (id, project_id, tenant_id, name, total_floors, total_units, status)
VALUES (
  '00000000-0000-0000-0000-000000000202',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000001',
  'Tower GV-A', 10, 80, 'construction'
) ON CONFLICT DO NOTHING;

-- ── 1. MORE UNITS (for 10 bookings) ──────────────────────────────────────────
INSERT INTO units (id, tenant_id, project_id, tower_id, unit_number, floor, type,
                   carpet_area_sqft, super_built_up_sqft, base_price, facing, status)
VALUES
  ('00000000-0000-0000-0000-000000000304','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000200',
   'A-301', 3, '3BHK', 1350, 1680, 7000000000, 'EAST', 'booked'),
  ('00000000-0000-0000-0000-000000000305','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000200',
   'A-401', 4, '2BHK', 950,  1220, 4700000000, 'NORTH','booked'),
  ('00000000-0000-0000-0000-000000000306','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000200',
   'A-501', 5, '4BHK', 1900, 2300, 9500000000, 'EAST', 'booked'),
  ('00000000-0000-0000-0000-000000000307','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000201',
   'B-101', 1, '2BHK', 950,  1200, 4300000000, 'WEST', 'registered'),
  ('00000000-0000-0000-0000-000000000308','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000201',
   'B-201', 2, '3BHK', 1400, 1720, 6500000000, 'NORTH','registered'),
  ('00000000-0000-0000-0000-000000000309','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000100','00000000-0000-0000-0000-000000000201',
   'B-301', 3, '2BHK', 980,  1240, 4800000000, 'EAST', 'booked'),
  ('00000000-0000-0000-0000-000000000310','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000202',
   'GV-A101',1, '2BHK', 920,  1180, 4200000000, 'EAST', 'booked')
ON CONFLICT DO NOTHING;

-- Update existing booked unit status to match
UPDATE units SET status = 'booked'
WHERE id IN (
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000302'
) AND status = 'available';

-- ── 2. CUSTOMERS ─────────────────────────────────────────────────────────────
INSERT INTO customers (id, tenant_id, lead_id, display_id, full_name, phone, phone_hash,
                       email, date_of_birth, gender, nationality, is_nri,
                       employment_type, employer_name, annual_income,
                       permanent_address, created_by, created_at)
VALUES
  -- From existing booked leads
  ('cc000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000001026','CUS-2026-00001',
   'Naresh Goud','+919876500026',md5('+919876500026'),'naresh.g@gmail.com',
   '1984-03-15','M','Indian',FALSE,
   'business_owner','Goud Constructions',18000000000,
   '{"line1":"Plot 45, Jubilee Hills","city":"Hyderabad","state":"Telangana","pin":"500033"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '25 days'),

  ('cc000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000001027','CUS-2026-00002',
   'Savitri Reddy','+919876500027',md5('+919876500027'),'savitri.r@gmail.com',
   '1990-07-22','F','Indian',FALSE,
   'salaried','Infosys Limited',2200000000,
   '{"line1":"Flat 3B, Kondapur","city":"Hyderabad","state":"Telangana","pin":"500084"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '22 days'),

  ('cc000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000001028','CUS-2026-00003',
   'Ashok Varma','+919876500028',md5('+919876500028'),NULL,
   '1979-11-05','M','Indian',FALSE,
   'self_employed','AV Pharma Distributors',25000000000,
   '{"line1":"H.No 8-2-293, Banjara Hills","city":"Hyderabad","state":"Telangana","pin":"500034"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '20 days'),

  -- Historical customers (older bookings)
  ('cc000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2025-00001',
   'K. Venkateswara Rao','+919876500040',md5('+919876500040'),'kvrao@yahoo.com',
   '1972-06-18','M','Indian',FALSE,
   'retired','(Retired) BHEL',NULL,
   '{"line1":"MIG-234, BHEL Township, Ramachandrapuram","city":"Hyderabad","state":"Telangana","pin":"500032"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '8 months'),

  ('cc000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2025-00002',
   'Sujatha Nambiar','+919876500041',md5('+919876500041'),'sujatha.n@gmail.com',
   '1985-02-28','F','Indian',FALSE,
   'salaried','TCS',1800000000,
   '{"line1":"Apt 12C, Gachibowli Heights","city":"Hyderabad","state":"Telangana","pin":"500032"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '6 months'),

  ('cc000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2026-00004',
   'Rajendra Prasad','+919876500042',md5('+919876500042'),'raj.prasad@gmail.com',
   '1981-09-12','M','Indian',FALSE,
   'business_owner','Prasad Textiles',15000000000,
   '{"line1":"Plot 88, Film Nagar","city":"Hyderabad","state":"Telangana","pin":"500033"}',
   '00000000-0000-0000-0000-000000000012', now() - interval '45 days'),

  ('cc000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2026-00005',
   'Meghana Raju','+919876500043',md5('+919876500043'),'meghana.r@outlook.com',
   '1993-04-30','F','Indian',FALSE,
   'salaried','Amazon India',2800000000,
   '{"line1":"Flat 5A, Whitefield Residency, Hitec City","city":"Hyderabad","state":"Telangana","pin":"500081"}',
   '00000000-0000-0000-0000-000000000011', now() - interval '60 days'),

  ('cc000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2026-00006',
   'Sunil Babu Reddy','+919876500044',md5('+919876500044'),'sunil.b@gmail.com',
   '1977-12-20','M','Indian',FALSE,
   'business_owner','SBR Enterprises',30000000000,
   '{"line1":"H.No 3-6-120, Himayatnagar","city":"Hyderabad","state":"Telangana","pin":"500029"}',
   '00000000-0000-0000-0000-000000000011', now() - interval '10 days'),

  -- NRI Customer
  ('cc000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000001',
   NULL,'CUS-2026-00007',
   'Pradeep Kumar Sharma','+919876500045',md5('+919876500045'),'pradeep.ks@gmail.com',
   '1980-08-14','M','Indian',TRUE,
   'nri_salaried','Emaar Properties LLC',35000000000,
   '{"line1":"Apt 1204, Marina Tower, Dubai Marina","city":"Dubai","country":"UAE"}',
   '00000000-0000-0000-0000-000000000011', now() - interval '15 days')
ON CONFLICT DO NOTHING;

-- ── 3. BOOKINGS ───────────────────────────────────────────────────────────────
INSERT INTO bookings (id, tenant_id, display_id, unit_id, project_id, customer_id, lead_id,
                      assigned_executive_id, channel_partner_id,
                      total_sale_value, token_amount, token_received_at,
                      status, payment_plan_type,
                      booking_date, agreement_date, registration_date,
                      possession_date_committed, created_by)
VALUES
  -- BK1: Naresh Goud — B-501, 3BHK, ₹68L, CLP
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'BK-2026-00001','00000000-0000-0000-0000-000000000303',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000001026',
   '00000000-0000-0000-0000-000000000011',NULL,
   6800000000,680000000, now() - interval '25 days',
   'agreement_signed','construction_linked',
   CURRENT_DATE - 25, CURRENT_DATE - 18, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK2: Savitri Reddy — A-201, 2BHK, ₹46L, Down Payment
  ('b0000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',
   'BK-2026-00002','00000000-0000-0000-0000-000000000302',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000001027',
   '00000000-0000-0000-0000-000000000013',NULL,
   4600000000,920000000, now() - interval '22 days',
   'agreement_signed','down_payment',
   CURRENT_DATE - 22, CURRENT_DATE - 15, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK3: Ashok Varma — A-102, 3BHK, ₹62L, CLP
  ('b0000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   'BK-2026-00003','00000000-0000-0000-0000-000000000301',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-000000001028',
   '00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000005001',
   6200000000,620000000, now() - interval '20 days',
   'booking_form_signed','construction_linked',
   CURRENT_DATE - 20, NULL, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK4: Rajendra Prasad — A-301, 3BHK, ₹70L, CLP
  ('b0000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',
   'BK-2026-00004','00000000-0000-0000-0000-000000000304',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000006',
   NULL,
   '00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000005001',
   7000000000,700000000, now() - interval '45 days',
   'agreement_signed','construction_linked',
   CURRENT_DATE - 45, CURRENT_DATE - 38, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK5: Meghana Raju — A-401, 2BHK, ₹47L, Down Payment
  ('b0000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000001',
   'BK-2026-00005','00000000-0000-0000-0000-000000000305',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000007',
   NULL,
   '00000000-0000-0000-0000-000000000011',NULL,
   4700000000,940000000, now() - interval '60 days',
   'agreement_signed','down_payment',
   CURRENT_DATE - 60, CURRENT_DATE - 50, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK6: K. Venkateswara Rao — B-101, 2BHK, ₹43L, Registered (historical)
  ('b0000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001',
   'BK-2025-00001','00000000-0000-0000-0000-000000000307',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000004',
   NULL,
   '00000000-0000-0000-0000-000000000011',NULL,
   4300000000,430000000, now() - interval '8 months',
   'registered','construction_linked',
   CURRENT_DATE - 240, CURRENT_DATE - 220, CURRENT_DATE - 180,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK7: Sujatha Nambiar — B-201, 3BHK, ₹65L, Registered (historical)
  ('b0000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001',
   'BK-2025-00002','00000000-0000-0000-0000-000000000308',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000005',
   NULL,
   '00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000005001',
   6500000000,650000000, now() - interval '6 months',
   'registered','construction_linked',
   CURRENT_DATE - 180, CURRENT_DATE - 165, CURRENT_DATE - 130,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK8: Sunil Babu Reddy — A-501, 4BHK, ₹95L (premium), CLP, CP-sourced
  ('b0000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000001',
   'BK-2026-00006','00000000-0000-0000-0000-000000000306',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000008',
   NULL,
   '00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000005001',
   9500000000,950000000, now() - interval '10 days',
   'booking_form_signed','construction_linked',
   CURRENT_DATE - 10, NULL, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK9: B-301, NRI — Pradeep Sharma — CLP
  ('b0000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000001',
   'BK-2026-00007','00000000-0000-0000-0000-000000000309',
   '00000000-0000-0000-0000-000000000100','cc000000-0000-0000-0000-000000000009',
   NULL,
   '00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000005001',
   4800000000,480000000, now() - interval '15 days',
   'agreement_signed','construction_linked',
   CURRENT_DATE - 15, CURRENT_DATE - 8, NULL,
   '2027-12-31','00000000-0000-0000-0000-000000000012'),

  -- BK10: Green Valley — A101, 2BHK
  ('b0000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001',
   'BK-2026-00008','00000000-0000-0000-0000-000000000310',
   '00000000-0000-0000-0000-000000000101','cc000000-0000-0000-0000-000000000006',
   NULL,
   '00000000-0000-0000-0000-000000000011',NULL,
   4200000000,420000000, now() - interval '5 days',
   'token_received','construction_linked',
   CURRENT_DATE - 5, NULL, NULL,
   '2028-03-31','00000000-0000-0000-0000-000000000012')
ON CONFLICT DO NOTHING;

-- Update booked leads to stage = 'booked'
UPDATE leads SET current_stage = 'booked'
WHERE id IN (
  '00000000-0000-0000-0000-000000001026',
  '00000000-0000-0000-0000-000000001027',
  '00000000-0000-0000-0000-000000001028'
);

-- ── 4. BOOKING COST BREAKUP (BK1 as sample) ──────────────────────────────────
INSERT INTO booking_cost_breakup (booking_id, tenant_id, component, quantity, rate, amount)
VALUES
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'BSP',     1700, 3294118, 5600000000),
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'PLC_FACING', 1700, 117647, 200000000),
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'PARKING_COVERED', 1, 50000000, 500000000),
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'CLUB_MEMBERSHIP', 1, 150000000, 150000000),
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'IFMS',    1, 100000000, 100000000),
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'GST',     1, 250000000, 250000000)
ON CONFLICT DO NOTHING;

-- ── 5. PAYMENT MILESTONES (CLP plan — 6 milestones per booking) ───────────────
-- Using a function-like approach with per-booking inserts
INSERT INTO payment_milestones (booking_id, tenant_id, milestone_number, name,
                                 trigger_type, due_date, amount, percentage,
                                 demand_raised, demand_raised_at)
SELECT b.id, b.tenant_id, ms.num, ms.name, ms.trigger_type,
       b.booking_date + ms.due_offset, (b.total_sale_value * ms.pct / 100)::BIGINT,
       ms.pct, ms.due_offset < 0, -- milestones with negative offset are past-due
       CASE WHEN ms.due_offset < 0 THEN b.booking_date + ms.due_offset + interval '2 days' ELSE NULL END
FROM bookings b
CROSS JOIN (VALUES
  (1,'On Booking',        'on_booking',     0,   10.0),
  (2,'Foundation Complete','construction',  30,   10.0),
  (3,'Plinth & Slab 2',   'construction',  90,   15.0),
  (4,'Slab 5 Complete',   'construction', 180,   15.0),
  (5,'Brickwork & Plaster','construction', 270,  20.0),
  (6,'On Possession',     'possession',   540,   30.0)
) AS ms(num, name, trigger_type, due_offset, pct)
WHERE b.tenant_id = '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- Mark milestone 1 (On Booking) as demand_raised for all bookings
UPDATE payment_milestones pm
SET demand_raised = TRUE, demand_raised_at = b.booking_date + interval '1 day'
FROM bookings b
WHERE pm.booking_id = b.id
  AND pm.milestone_number = 1
  AND b.tenant_id = '00000000-0000-0000-0000-000000000001';

-- Mark milestone 2 (Foundation) raised for bookings older than 35 days
UPDATE payment_milestones pm
SET demand_raised = TRUE, demand_raised_at = b.booking_date + interval '32 days'
FROM bookings b
WHERE pm.booking_id = b.id
  AND pm.milestone_number = 2
  AND b.booking_date <= CURRENT_DATE - 35
  AND b.tenant_id = '00000000-0000-0000-0000-000000000001';

-- ── 6. PAYMENT DEMANDS ────────────────────────────────────────────────────────
-- Demand 1 (On Booking) — for all 10 bookings
INSERT INTO payment_demands (booking_id, tenant_id, milestone_id, demand_number,
                              amount_demanded, gst_amount, due_date, status,
                              sent_at, sent_via, amount_received)
SELECT
  pm.booking_id,
  pm.tenant_id,
  pm.id,
  'DMD-' || EXTRACT(YEAR FROM b.booking_date)::TEXT || '-' ||
    LPAD(ROW_NUMBER() OVER (ORDER BY b.booking_date)::TEXT, 5, '0'),
  pm.amount,
  (pm.amount * 0.05)::BIGINT,            -- 5% GST on construction
  b.booking_date + 7,
  CASE
    WHEN b.booking_date + 7 < CURRENT_DATE THEN 'paid'
    ELSE 'sent'
  END::demand_status,
  b.booking_date + 2,
  ARRAY['email','sms'],
  CASE
    WHEN b.booking_date + 7 < CURRENT_DATE THEN pm.amount + (pm.amount * 0.05)::BIGINT
    ELSE 0
  END
FROM payment_milestones pm
JOIN bookings b ON b.id = pm.booking_id
WHERE pm.milestone_number = 1
  AND pm.tenant_id = '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- Demand 2 (Foundation) — for bookings ≥ 35 days old (BK4, BK5, BK6, BK7)
INSERT INTO payment_demands (booking_id, tenant_id, milestone_id, demand_number,
                              amount_demanded, gst_amount, due_date, status,
                              sent_at, sent_via, amount_received)
SELECT
  pm.booking_id,
  pm.tenant_id,
  pm.id,
  'DMD-2026-F' || LPAD(ROW_NUMBER() OVER (ORDER BY b.booking_date)::TEXT, 4, '0'),
  pm.amount,
  (pm.amount * 0.05)::BIGINT,
  b.booking_date + 37,
  CASE
    WHEN b.booking_date + 37 + 15 < CURRENT_DATE THEN 'paid'
    WHEN b.booking_date + 37 < CURRENT_DATE THEN 'overdue'
    ELSE 'sent'
  END::demand_status,
  b.booking_date + 33,
  ARRAY['email','sms','whatsapp'],
  CASE
    WHEN b.booking_date + 37 + 15 < CURRENT_DATE
    THEN pm.amount + (pm.amount * 0.05)::BIGINT
    ELSE 0
  END
FROM payment_milestones pm
JOIN bookings b ON b.id = pm.booking_id
WHERE pm.milestone_number = 2
  AND pm.demand_raised = TRUE
  AND pm.tenant_id = '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- ── 7. PAYMENT RECEIPTS (actual money received) ───────────────────────────────
-- Token receipts for all bookings
INSERT INTO payment_receipts (booking_id, tenant_id, receipt_number, amount, gst_amount,
                               payment_date, payment_mode, utr_number, created_by)
VALUES
  ('b0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00001', 680000000, 34000000,
   CURRENT_DATE - 25, 'RTGS', 'HDFC0002026052301', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00002', 920000000, 46000000,
   CURRENT_DATE - 22, 'NEFT', 'ICIC0002026052601', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00003', 620000000, 31000000,
   CURRENT_DATE - 20, 'RTGS', 'SBIN0002026052801', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00004', 700000000, 35000000,
   CURRENT_DATE - 45, 'RTGS', 'HDFC0002026050301', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00005', 940000000, 47000000,
   CURRENT_DATE - 60, 'NEFT', 'ICIC0002026041801', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001',
   'RCP-2025-00001', 430000000, 21500000,
   CURRENT_DATE - 240,'RTGS', 'HDFC0002025101001', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001',
   'RCP-2025-00002', 650000000, 32500000,
   CURRENT_DATE - 180,'RTGS', 'SBIN0002025120101', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00006', 950000000, 47500000,
   CURRENT_DATE - 10, 'RTGS', 'HDFC0002026061001', '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00007', 480000000, 24000000,
   CURRENT_DATE - 15, 'FIRC', 'FIRC2026061501',    '00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00008', 420000000, 21000000,
   CURRENT_DATE - 5,  'UPI',  'UPI2026061501234',  '00000000-0000-0000-0000-000000000011')
ON CONFLICT DO NOTHING;

-- Foundation milestone receipts (for older bookings BK4, BK5, BK6, BK7)
INSERT INTO payment_receipts (booking_id, tenant_id, receipt_number, amount, gst_amount,
                               payment_date, payment_mode, utr_number, created_by)
VALUES
  ('b0000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00009', 700000000, 35000000,
   CURRENT_DATE - 8, 'RTGS', 'HDFC0002026061201','00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000001',
   'RCP-2026-00010', 470000000, 23500000,
   CURRENT_DATE - 5, 'NEFT', 'ICIC0002026061501','00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001',
   'RCP-2025-00003', 430000000, 21500000,
   CURRENT_DATE - 200,'RTGS','HDFC0002025111001','00000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001',
   'RCP-2025-00004', 650000000, 32500000,
   CURRENT_DATE - 140,'RTGS','SBIN0002026010101','00000000-0000-0000-0000-000000000012')
ON CONFLICT DO NOTHING;

-- ── 8. CP COMMISSION RECORDS ──────────────────────────────────────────────────
-- Skipped: cp_commissions table schema (V10) differs from seed expectations.
-- Commission data populated separately after schema alignment.

-- ── 9. TOWER MILESTONES (construction progress) ───────────────────────────────
-- Tower A — 68% complete
INSERT INTO tower_milestones (tenant_id, tower_id, project_id, name, sequence,
                               planned_date, actual_date, revised_date, status,
                               completion_pct, rera_reportable, photo_urls)
VALUES
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Site Clearance & Layout',1,
   '2025-07-01','2025-07-05',NULL,'completed',100,TRUE,
   ARRAY['https://sth-crm-uploads.s3.ap-south-1.amazonaws.com/site/ta-m1-01.jpg']),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Foundation & Pile Work',2,
   '2025-08-15','2025-08-28',NULL,'completed',100,TRUE,
   ARRAY['https://sth-crm-uploads.s3.ap-south-1.amazonaws.com/site/ta-m2-01.jpg']),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Plinth & Ground Slab',3,
   '2025-10-01','2025-10-20',NULL,'completed',100,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Slab 2 & 3',4,
   '2025-12-01','2026-01-10','2025-12-20','completed',100,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Slab 4 & 5',5,
   '2026-02-15','2026-03-20','2026-03-01','completed',100,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Slab 6 & 7 (Current)',6,
   '2026-04-30',NULL,NULL,'in_progress',68,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Slab 8 to 10',7,
   '2026-07-31',NULL,NULL,'pending',0,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Brickwork & Plastering',8,
   '2026-10-31',NULL,NULL,'pending',0,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'Flooring, Tiling & MEP',9,
   '2027-03-31',NULL,NULL,'pending',0,TRUE,NULL),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   'OC & Possession',10,
   '2027-12-31',NULL,NULL,'pending',0,TRUE,NULL)
ON CONFLICT DO NOTHING;

-- Tower B — 35% complete
INSERT INTO tower_milestones (tenant_id, tower_id, project_id, name, sequence,
                               planned_date, actual_date, revised_date, status,
                               completion_pct, rera_reportable)
VALUES
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Site Clearance & Layout',1,
   '2025-10-01','2025-10-08',NULL,'completed',100,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Foundation & Pile Work',2,
   '2025-11-30','2025-12-15',NULL,'completed',100,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Plinth & Ground Slab',3,
   '2026-01-31','2026-02-20',NULL,'completed',100,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Slab 2 & 3 (Current)',4,
   '2026-04-30',NULL,NULL,'in_progress',35,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Slab 4 to 7',5,
   '2026-09-30',NULL,NULL,'pending',0,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'Slab 8 to 12',6,
   '2027-03-31',NULL,NULL,'pending',0,TRUE),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   'OC & Possession',7,
   '2027-12-31',NULL,NULL,'pending',0,TRUE)
ON CONFLICT DO NOTHING;

-- Weekly progress updates
INSERT INTO construction_progress_updates (tenant_id, tower_id, project_id,
                                            update_date, overall_pct,
                                            structure_pct, finishing_pct, mep_pct,
                                            narration, submitted_by)
VALUES
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000100',
   CURRENT_DATE - 2, 68, 72, 12, 8,
   'Tower A slab 6 concreting on 4 floors completed. Slab 7 shuttering in progress on floors 1-3. No safety incidents this week.',
   '00000000-0000-0000-0000-000000000011'),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000100',
   CURRENT_DATE - 2, 35, 40, 0, 0,
   'Tower B slab 2 concreting completed on floors 1-4. Column casting in progress for slab 3.',
   '00000000-0000-0000-0000-000000000011')
ON CONFLICT DO NOTHING;

-- ── 10. RERA REGISTRATIONS ────────────────────────────────────────────────────
INSERT INTO rera_registrations (tenant_id, project_id, rera_number, state,
                                 authority_name, registration_date, validity_date,
                                 status, total_units_registered,
                                 promoter_name, promoter_pan)
VALUES
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000100',
   'P02400012345','Telangana','TSRERA',
   '2024-06-01','2028-05-31',
   'active', 120,
   'Sri Tirumala Housing Pvt. Ltd.','AABCS1234T'),
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101',
   'P02400012346','Telangana','TSRERA',
   '2024-09-01','2028-08-31',
   'active', 80,
   'Sri Tirumala Housing Pvt. Ltd.','AABCS1234T')
ON CONFLICT DO NOTHING;

-- ── 11. CAMPAIGN DAILY METRICS ────────────────────────────────────────────────
INSERT INTO campaign_daily_metrics (tenant_id, campaign_id, metric_date,
                                     spend, impressions, clicks, leads_generated,
                                     ctr_pct, cpl)
SELECT
  c.tenant_id, c.id,
  d.metric_date,
  CASE c.name
    WHEN 'Gachibowli Launch - FB May' THEN (50000 + (RANDOM() * 20000)::INT) * 100
    WHEN 'Google PMax - Heights'      THEN (80000 + (RANDOM() * 30000)::INT) * 100
    ELSE                                   (25000 + (RANDOM() * 10000)::INT) * 100
  END,
  CASE c.name
    WHEN 'Gachibowli Launch - FB May' THEN (15000 + (RANDOM() * 5000)::INT)
    WHEN 'Google PMax - Heights'      THEN (8000  + (RANDOM() * 3000)::INT)
    ELSE                                   (5000  + (RANDOM() * 2000)::INT)
  END,
  CASE c.name
    WHEN 'Gachibowli Launch - FB May' THEN (120 + (RANDOM() * 60)::INT)
    WHEN 'Google PMax - Heights'      THEN (200 + (RANDOM() * 80)::INT)
    ELSE                                   (60  + (RANDOM() * 30)::INT)
  END,
  CASE c.name
    WHEN 'Gachibowli Launch - FB May' THEN (3 + (RANDOM() * 3)::INT)
    WHEN 'Google PMax - Heights'      THEN (4 + (RANDOM() * 4)::INT)
    ELSE                                   (2 + (RANDOM() * 2)::INT)
  END,
  CASE c.name
    WHEN 'Gachibowli Launch - FB May' THEN 0.82
    WHEN 'Google PMax - Heights'      THEN 2.45
    ELSE                                   1.18
  END,
  NULL
FROM campaigns c
CROSS JOIN (
  SELECT CURRENT_DATE - s AS metric_date
  FROM generate_series(1, 30) s
) d
WHERE c.tenant_id = '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- ── 12. LEAD AI SCORES ────────────────────────────────────────────────────────
INSERT INTO lead_ai_scores (tenant_id, lead_id, score,
                             intent_score, affordability_score, timeline_score,
                             source_quality, activity_score,
                             booking_probability, churn_risk, recommended_action,
                             explanation, model_version)
SELECT
  l.tenant_id,
  l.id,
  l.score,
  ROUND((l.score * 0.30 + RANDOM() * 10)::NUMERIC, 2),
  ROUND((l.score * 0.25 + RANDOM() * 10)::NUMERIC, 2),
  ROUND((l.score * 0.20 + RANDOM() * 10)::NUMERIC, 2),
  CASE l.source
    WHEN 'Walk-in'      THEN 85.0
    WHEN 'Reference'    THEN 90.0
    WHEN 'Google Ads'   THEN 70.0
    WHEN 'Facebook Lead Ads' THEN 60.0
    ELSE 55.0
  END,
  ROUND((l.score * 0.15 + RANDOM() * 5)::NUMERIC, 2),
  ROUND((l.score * 0.85)::NUMERIC, 2),
  CASE
    WHEN l.score >= 75 THEN 'low'
    WHEN l.score >= 50 THEN 'medium'
    WHEN l.score >= 30 THEN 'high'
    ELSE 'critical'
  END,
  CASE
    WHEN l.current_stage IN ('negotiation','site_visited') THEN 'Schedule immediate call — high intent signal'
    WHEN l.current_stage = 'qualified'                     THEN 'Invite for site visit this weekend'
    WHEN l.current_stage = 'contacted'                     THEN 'Send personalised brochure via WhatsApp'
    ELSE                                                        'Attempt second contact — 3-day window'
  END,
  'Score based on engagement pattern, source quality, budget-to-unit-price match, and days-since-last-contact.',
  'speed-ai-v1.0'
FROM leads l
WHERE l.tenant_id = '00000000-0000-0000-0000-000000000001'
  AND l.deleted_at IS NULL
ON CONFLICT (lead_id) DO UPDATE
  SET score = EXCLUDED.score, computed_at = now();

-- ── 13. AI ALERT RULES ────────────────────────────────────────────────────────
INSERT INTO ai_alert_rules (tenant_id, rule_name, rule_type, condition_json,
                              severity, notify_roles)
VALUES
  ('00000000-0000-0000-0000-000000000001',
   'Overdue Payment Alert','collection_overdue',
   '{"days_overdue": 7, "min_amount": 100000000}',
   'high', ARRAY['SUPER_ADMIN','SALES_HEAD']),
  ('00000000-0000-0000-0000-000000000001',
   'Lead Idle 5 Days','lead_idle',
   '{"idle_days": 5, "stages": ["contacted","qualified"]}',
   'medium', ARRAY['SALES_HEAD','TEAM_LEAD']),
  ('00000000-0000-0000-0000-000000000001',
   'Construction Milestone Delay','milestone_delay',
   '{"delay_days": 14}',
   'high', ARRAY['SUPER_ADMIN','SALES_HEAD']),
  ('00000000-0000-0000-0000-000000000001',
   'RERA Expiry Warning','rera_expiry',
   '{"days_before": 90}',
   'critical', ARRAY['SUPER_ADMIN']),
  ('00000000-0000-0000-0000-000000000001',
   'CP Commission Pending > 30 Days','cp_commission_due',
   '{"days_pending": 30}',
   'medium', ARRAY['SALES_HEAD'])
ON CONFLICT DO NOTHING;

-- ── 14. SPEED QUERY HISTORY (demo queries for morning brief context) ──────────
INSERT INTO speed_queries (tenant_id, user_id, query_text, query_type,
                            tokens_used, cost_usd, latency_ms, cache_hit)
SELECT
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000010',
  q.query, 'dashboard',
  q.tokens, q.cost, q.ms, q.cached
FROM (VALUES
  ('Show me today''s collections and outstanding dues', 4820, 0.014460, 52300, FALSE),
  ('Which project is performing better this month?',    3950, 0.011850, 48100, FALSE),
  ('Sales pipeline overview with conversion rates',     4210, 0.012630, 50800, TRUE),
  ('Top performing sales executives this week',         3680, 0.011040, 45200, TRUE),
  ('Show overdue payments and defaulter list',          4440, 0.013320, 51600, FALSE),
  ('Channel partner bookings this month',               3520, 0.010560, 43900, TRUE),
  ('Construction progress Tower A and Tower B',         3890, 0.011670, 47300, FALSE),
  ('NRI booking summary and FIRC status',               3750, 0.011250, 46100, FALSE)
) AS q(query, tokens, cost, ms, cached)
ON CONFLICT DO NOTHING;

-- ── 15. UPDATE CAMPAIGNS WITH NEW MARKETING FIELDS ────────────────────────────
UPDATE campaigns
SET campaign_type = 'digital',
    platform      = 'meta_fb',
    objective     = 'lead_generation',
    project_id    = '00000000-0000-0000-0000-000000000100',
    utm_source    = 'facebook',
    utm_medium    = 'cpc',
    utm_campaign  = 'gachibowli-launch-may26'
WHERE id = '00000000-0000-0000-0000-000000000400';

UPDATE campaigns
SET campaign_type = 'digital',
    platform      = 'google_search',
    objective     = 'lead_generation',
    project_id    = '00000000-0000-0000-0000-000000000100',
    utm_source    = 'google',
    utm_medium    = 'cpc',
    utm_campaign  = 'heights-pmax-q2'
WHERE id = '00000000-0000-0000-0000-000000000401';

UPDATE campaigns
SET campaign_type = 'digital',
    platform      = 'other',
    objective     = 'lead_generation',
    project_id    = '00000000-0000-0000-0000-000000000100',
    utm_source    = '99acres',
    utm_medium    = 'listing',
    utm_campaign  = '99acres-premium-jun26'
WHERE id = '00000000-0000-0000-0000-000000000402';

-- ── 16. REFRESH ALL MATERIALIZED VIEWS ───────────────────────────────────────
-- Non-concurrent refresh (safe on first run — no existing rows to lock against)
REFRESH MATERIALIZED VIEW mv_project_financials;
REFRESH MATERIALIZED VIEW mv_executive_kpis;
REFRESH MATERIALIZED VIEW mv_sales_leaderboard;
REFRESH MATERIALIZED VIEW mv_cp_performance;
REFRESH MATERIALIZED VIEW mv_cashflow_projection;
REFRESH MATERIALIZED VIEW mv_lead_funnel;
REFRESH MATERIALIZED VIEW mv_debtors_aging;
REFRESH MATERIALIZED VIEW mv_monthly_collections;
REFRESH MATERIALIZED VIEW mv_campaign_roi;
