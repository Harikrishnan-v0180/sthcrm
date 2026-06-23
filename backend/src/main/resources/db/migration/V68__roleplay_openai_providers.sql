-- V56: Add STT/TTS provider tracking columns to roleplay_turns and roleplay_evaluations
-- Also adds usage tracking columns for cost monitoring

ALTER TABLE roleplay_turns
    ADD COLUMN IF NOT EXISTS stt_provider        VARCHAR(30),
    ADD COLUMN IF NOT EXISTS stt_model           VARCHAR(80),
    ADD COLUMN IF NOT EXISTS stt_duration_ms     INTEGER,
    ADD COLUMN IF NOT EXISTS stt_audio_seconds   NUMERIC(8,3),
    ADD COLUMN IF NOT EXISTS tts_provider        VARCHAR(30),
    ADD COLUMN IF NOT EXISTS tts_model           VARCHAR(80),
    ADD COLUMN IF NOT EXISTS tts_duration_ms     INTEGER;

ALTER TABLE roleplay_evaluations
    ADD COLUMN IF NOT EXISTS evaluation_input_tokens       INTEGER,
    ADD COLUMN IF NOT EXISTS evaluation_cached_input_tokens INTEGER,
    ADD COLUMN IF NOT EXISTS evaluation_output_tokens      INTEGER,
    ADD COLUMN IF NOT EXISTS evaluation_latency_ms         BIGINT;

COMMENT ON COLUMN roleplay_turns.stt_provider      IS 'openai | sarvam | browser';
COMMENT ON COLUMN roleplay_turns.stt_model         IS 'e.g. gpt-4o-mini-transcribe';
COMMENT ON COLUMN roleplay_turns.tts_provider      IS 'openai | gemini | sarvam';
COMMENT ON COLUMN roleplay_turns.tts_model         IS 'e.g. gpt-4o-mini-tts';
COMMENT ON COLUMN roleplay_evaluations.evaluation_input_tokens IS 'OpenAI input token count';
COMMENT ON COLUMN roleplay_evaluations.evaluation_cached_input_tokens IS 'OpenAI cached input tokens';
COMMENT ON COLUMN roleplay_evaluations.evaluation_output_tokens IS 'OpenAI output token count';
