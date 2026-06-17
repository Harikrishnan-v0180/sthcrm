-- V45__seed_real_users.sql
-- Onboarding seed for the live Sri Tirumala team + channel-partner BDOs.
-- Every user is created with must_change_password=TRUE and a 10-char
-- temp password (BCrypt-hashed below). The first login forces a password
-- change; afterwards users fill their own profile (address, DOB, gender,
-- real email).
-- Source spreadsheet: 'CRM List from WhatsApp (1).xlsx' (Jun 2026).

DO $$
DECLARE
  v_tenant_id UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849441444@onboard.sthcrm.in', '+919849441444', '$2b$10$ZJ9OU7vxWZZ7u3Zozk9CrOSp58z9XW3YFhtxFl5UjBDChMQkN1SK2', 'Nagarjuna Sir', 'SUPER_ADMIN', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7032906161@onboard.sthcrm.in', '+917032906161', '$2b$10$PkzTP36o8OLAVCRfnpQI6OdKQOHaLU3vXZWvEb8cwo92beJv6wRVm', 'Vijiya Sharma', 'SALES_HEAD', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7207939937@onboard.sthcrm.in', '+917207939937', '$2b$10$c/xZb839nkBg//EG8u5HUOVjyyY3tGvdDFZHCUpo6nldBQYDoXLRe', 'Sourabh Sharma', 'TEAM_LEAD', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9912472124@onboard.sthcrm.in', '+919912472124', '$2b$10$XrLY4ci0g.NJv4ABJHETpu7njEUO6x3lr3g8fH1rStqUukP7EWtSa', 'Police Manchendra Rao', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7416163692@onboard.sthcrm.in', '+917416163692', '$2b$10$9lm9DchNA0BIIeoSRXfK9uPFJCEkKw68lmykx4Rhyp.KQZCn8cLrq', 'Madhavi', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7207939936@onboard.sthcrm.in', '+917207939936', '$2b$10$QSd0hAf7mPq1xsDExTVxj.2h.oLf.9yHuD3CBIxDOKFJzKwxxsM.2', 'Shruti', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9502883839@onboard.sthcrm.in', '+919502883839', '$2b$10$8bOYPceuqyJJoW9ziduLoelwxT1TVRhrFGRnVeOSCOlKtmhUXfycW', 'B.P.ANJANI KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9848098716@onboard.sthcrm.in', '+919848098716', '$2b$10$oD.l7UkmyPipyUQodZ5LZedSY.FuZit54fIzJoSgGG3IKU5FBleOC', 'B.RAMULU', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849258408@onboard.sthcrm.in', '+919849258408', '$2b$10$6dsUiNxmXhdehEyEtySrYu.0jiWPYKLfmNVLVz084vfV/ivtQAgku', 'B.NARASIMHULU', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9989445732@onboard.sthcrm.in', '+919989445732', '$2b$10$QdJYL/8nn4Iou4QqM5qqXuJV0aMRxxGmwPnF5gCtlpQG1OE8/4ntK', 'T.MADHU BABU', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9963551888@onboard.sthcrm.in', '+919963551888', '$2b$10$f6nDBs3kTZkzqdcjdVlzRO2sl99DjY2SQi035skd7myQTTgdOfTuu', 'K.V RAMARAO', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9246525701@onboard.sthcrm.in', '+919246525701', '$2b$10$SkBmaDuot6sF4spvItQ4huI79ardk/WE/kyq04Nv1YI4kQmJSqlCa', 'L.SURESH KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849516831@onboard.sthcrm.in', '+919849516831', '$2b$10$Lrs4xnqP.3P8mZonErIs3OHPmlk6f6jKVsrKm3.iKCVMkj0AiLlLm', 'LIYAKHAT ALI KHAN', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7780446450@onboard.sthcrm.in', '+917780446450', '$2b$10$gnokbtnakRVwRmI.wSckGeOYBjhgNuvXTzwXLTxxl9c.Y5BJa04nS', 'M.SARADA', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9885684898@onboard.sthcrm.in', '+919885684898', '$2b$10$hbh/Q7vXqKlOzmIsy6rGFet1FrM7umQcNMDX6.4kCsY8LvLFLa3zS', 'N.RAJ KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849003403@onboard.sthcrm.in', '+919849003403', '$2b$10$SnRReHpiZjBE06YHotK0Z.rg7cXJkfozvgokDwX2CvGVtW5CRDQkG', 'SATYAPAL SINGH', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849118578@onboard.sthcrm.in', '+919849118578', '$2b$10$.uYMIH51ONgARkFSnYL7.eu9.DyrIHXvziDjQ.wZvsDUNol3lnTD2', 'K.LINGAM', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9866111927@onboard.sthcrm.in', '+919866111927', '$2b$10$rV0aq.nA5PyF5P2Fee/pGeuluKxL7Eu3VW1qv6Hz.8X37eThBH8xa', 'T.LAXMI NARAYANA', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9394130878@onboard.sthcrm.in', '+919394130878', '$2b$10$O0hsjjIUyIdp/AbS1aIJP.v0uTq.fv7IaMElR5afLhDyRsr4es1si', 'MOHD MOIN', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9493437520@onboard.sthcrm.in', '+919493437520', '$2b$10$/qR5FN76fGA9YoN0Ku.r4OX1IilmesYgB9pIlH9Hufd4c8DqDy6/q', 'YOUNUS MIYA', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849306931@onboard.sthcrm.in', '+919849306931', '$2b$10$nudwcg884glVj/BJ0MDt9evRLLXHD2T2Oj1w3yNmfo/.5HzvbsJ3K', 'J.VENKATESH', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9949526697@onboard.sthcrm.in', '+919949526697', '$2b$10$CPllHs1eSthnySX7Ml8U6ur/SUFg/65uiDhgwGP5eH7CG3lXbBZ2O', 'CH.SHIVA NAGESWAR RAO', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9246530897@onboard.sthcrm.in', '+919246530897', '$2b$10$Oam1LUiwlPq3IOQEcl3fA.ftoXotksPvh7eJ1sk0PTU1p2.mOMU5q', 'B.RAMESH SINGH', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849677556@onboard.sthcrm.in', '+919849677556', '$2b$10$VnbU0c9ep3GhEmbipcY2j.8r1kLFNkbNzdBinuc44EAlHb1KJGIUq', 'M.PRABHAKAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849512095@onboard.sthcrm.in', '+919849512095', '$2b$10$HpOQ219HZw68zACiS/Trs.Jc4h0LzDkJy7uds.0mKs7hwFXrPdD3q', 'B.N.REDDY', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9849181559@onboard.sthcrm.in', '+919849181559', '$2b$10$9nMeH5Sg2kKXlo9451Sc0OhNAYFzM1/ptYvUhn7oIFSzC.e6z/uOS', 'S.P.REDDY', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '8099833007@onboard.sthcrm.in', '+918099833007', '$2b$10$EoF.MRu2D/bWvXYRJjunoetsknK09pa/3yxhq0tEqr7DGEK7ZUAci', 'V.SHASHIKANTH', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9989097678@onboard.sthcrm.in', '+919989097678', '$2b$10$AceIIJbi54CigyaFBT8PquXwfbssKbXIqt/PWcFs4GzswdiYno6ty', 'S.K.D.KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7799207799@onboard.sthcrm.in', '+917799207799', '$2b$10$rLuiZN5PLWJiqu61T96wwe4bn//jMTMccG9ndXjWU4phyb1JCtJiy', 'S.NIKHIL KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7893577295@onboard.sthcrm.in', '+917893577295', '$2b$10$wOgVQ20uokQ0bQxHeOMGsuZLHs0iZUWKLWlTRbBK2zD6A50saExIq', 'D.LAKSHMI DEVI', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '7013618629@onboard.sthcrm.in', '+917013618629', '$2b$10$PpCfHP4cgqh.o/xDF5FFTeSMx2vtNv3JHSMNi8yU6EzevfGseRzIm', 'MOHD ABDUL KALEEL', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '8886211330@onboard.sthcrm.in', '+918886211330', '$2b$10$5I.oE.EN1HlBxbUuAJMD.utampaFT87PB/0i0FoLgD9cYRuVxa782', 'C.BHARATH KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9966009503@onboard.sthcrm.in', '+919966009503', '$2b$10$3olG5.WfcvU.YZn6MfqmJOP5.hZkZ7P0dsbVRZMLRKF95TA5bt2TS', 'B.DILIP KUMAR', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9989076935@onboard.sthcrm.in', '+919989076935', '$2b$10$buGAhAO68hzGALU28SpTy.mj9j7IzGcVlM2rNSgey1jIivsESNxWm', 'Mohd. Missabuddin', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9948947889@onboard.sthcrm.in', '+919948947889', '$2b$10$6.0X6bO2i0BLJy1bHKZHYu2Log.s0Ydh3EjqzPQetykugYAE/GPjS', 'Sarin Kumar', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '9059618215@onboard.sthcrm.in', '+919059618215', '$2b$10$go0ZWIHNPAggVfxNuKn5c.U8oo88kFfl8qbWKUJAnvO0y5mvBvu86', 'Sathvik Rajpurohit', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
  INSERT INTO users (tenant_id, email, phone, password_hash, full_name, role, status, must_change_password, temp_password_issued_at)
  VALUES (v_tenant_id, '8121326346@onboard.sthcrm.in', '+918121326346', '$2b$10$Jb3mCVkKZfOp0oEBGZVPpuIYkuX60p2S2EEtd2PDS1EPGldgz1R/C', 'Akhil', 'SALES_EXECUTIVE', 'active', TRUE, now())
  ON CONFLICT (tenant_id, email) DO NOTHING;
END $$;
