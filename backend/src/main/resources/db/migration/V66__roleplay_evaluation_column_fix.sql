-- Widen prompt_version: "roleplay-evaluation-v1" is 22 chars, VARCHAR(20) was too narrow
ALTER TABLE roleplay_evaluations
  ALTER COLUMN prompt_version TYPE VARCHAR(60);
