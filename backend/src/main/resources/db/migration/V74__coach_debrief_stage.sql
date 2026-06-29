-- AI Coach Debrief: stage tracking + TTS voice persistence
-- ==========================================================

-- Coaching stage for context-aware prompt generation
ALTER TABLE coach_debrief_sessions
    ADD COLUMN IF NOT EXISTS current_stage       VARCHAR(30) NOT NULL DEFAULT 'OPENING',
    ADD COLUMN IF NOT EXISTS asked_questions_json TEXT;

-- TTS voice settings on the role-play session so the same voice is reused
-- in coach debrief (resolved server-side from language + gender on first call,
-- then persisted here — the frontend never sees or controls these fields).
ALTER TABLE roleplay_sessions
    ADD COLUMN IF NOT EXISTS tts_provider  VARCHAR(20),
    ADD COLUMN IF NOT EXISTS tts_model     VARCHAR(50),
    ADD COLUMN IF NOT EXISTS tts_speaker   VARCHAR(50),
    ADD COLUMN IF NOT EXISTS tts_language  VARCHAR(10);
