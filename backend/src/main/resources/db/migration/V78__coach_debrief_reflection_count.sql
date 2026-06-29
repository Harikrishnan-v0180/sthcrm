-- Tracks how many reflection questions have been asked for the current weak-turn coaching cycle.
-- Reset to 0 when the stage advances past REFLECTION.
ALTER TABLE coach_debrief_sessions
    ADD COLUMN IF NOT EXISTS reflection_count INT NOT NULL DEFAULT 0;
