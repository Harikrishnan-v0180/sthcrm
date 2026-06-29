-- Coach Debrief voice profile: store the exact Sarvam speaker from the original
-- Role-Play session so the debrief uses the same voice without guessing.
-- =============================================================================

-- Additional voice fields on roleplay_sessions (pace + codec were missing from V74)
ALTER TABLE roleplay_sessions
    ADD COLUMN IF NOT EXISTS tts_pace        DECIMAL(4,2),
    ADD COLUMN IF NOT EXISTS tts_audio_codec VARCHAR(10);

-- Voice profile copied from the source roleplay session at debrief-creation time.
-- voice_profile_source tracks whether the profile came from the session ('SESSION'),
-- was computed as a tenant default ('TENANT_DEFAULT'), or was a manual override
-- ('OVERRIDE'). Null means the debrief pre-dates this migration.
ALTER TABLE coach_debrief_sessions
    ADD COLUMN IF NOT EXISTS coach_voice_provider    VARCHAR(20),
    ADD COLUMN IF NOT EXISTS coach_voice_model       VARCHAR(50),
    ADD COLUMN IF NOT EXISTS coach_voice_speaker     VARCHAR(50),
    ADD COLUMN IF NOT EXISTS coach_voice_language    VARCHAR(10),
    ADD COLUMN IF NOT EXISTS coach_voice_pace        DECIMAL(4,2),
    ADD COLUMN IF NOT EXISTS coach_voice_audio_codec VARCHAR(10),
    ADD COLUMN IF NOT EXISTS voice_profile_source    VARCHAR(30);
