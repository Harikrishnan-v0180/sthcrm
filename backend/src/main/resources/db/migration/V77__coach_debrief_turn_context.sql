-- V77: Add requested_category and coach_intent to coach_debrief_turns.
--
-- requested_category: EvaluationCategory enum name the employee asked about
--   (e.g. PROJECT_KNOWLEDGE). Null for general reflection turns.
-- coach_intent: the intent the coach used when generating its response
--   (mirrors CoachReply.coachIntent). Allows the frontend to render
--   category-specific result panels.

ALTER TABLE coach_debrief_turns
    ADD COLUMN IF NOT EXISTS requested_category VARCHAR(40),
    ADD COLUMN IF NOT EXISTS coach_intent        VARCHAR(40);
