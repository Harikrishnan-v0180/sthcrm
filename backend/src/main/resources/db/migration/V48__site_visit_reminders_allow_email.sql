-- V48: allow 'email' as a reminder channel on site_visit_reminders.
--
-- SiteVisitService.createVisit() unconditionally writes three reminder rows
-- on every visit creation:
--   - executive whatsapp,  1h before
--   - customer  whatsapp,  1h before
--   - customer  email,    24h before
--
-- V8's original CHECK constraint only allowed ('sms','whatsapp','push'), so
-- the email reminder insert hit a DataIntegrityViolationException whenever a
-- visit was scheduled more than 24h out (and silently skipped — without
-- failing the transaction — when scheduled <24h out, because createReminder
-- short-circuits past-reminders before insert).
--
-- This was masked until CI ran the SiteVisitServiceIntegrationTest with a
-- 2-day-out visit time and the constraint fired.

ALTER TABLE site_visit_reminders DROP CONSTRAINT IF EXISTS site_visit_reminders_channel_check;

ALTER TABLE site_visit_reminders
  ADD CONSTRAINT site_visit_reminders_channel_check
  CHECK (channel IN ('sms', 'whatsapp', 'push', 'email'));
