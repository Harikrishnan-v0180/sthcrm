-- Add structured conversation state column to track answered/asked topics per session.
-- Enables contextual follow-up question selection and prevents repeated questions.

ALTER TABLE roleplay_sessions
  ADD COLUMN IF NOT EXISTS conversation_state_json JSONB;
