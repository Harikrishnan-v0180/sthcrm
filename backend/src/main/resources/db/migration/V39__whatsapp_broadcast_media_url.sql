-- Media templates in AiSensy (image / video / document headers) require a
-- mediaUrl per send. Without it the API returns 400 "Media URL Missing".
-- Stored per-broadcast so the same URL is used for every recipient in the
-- batch — that's how AiSensy modeled it.

ALTER TABLE whatsapp_broadcasts
  ADD COLUMN media_url VARCHAR(2048);
