-- Track when the Speed AI morning brief was last spoken for each user (once per day).
ALTER TABLE speed_ai_consent_log
    ADD COLUMN IF NOT EXISTS last_morning_brief_at DATE NULL;
