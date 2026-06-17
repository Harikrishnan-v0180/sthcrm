-- AiSensy's send API requires a "Live Campaign" with the same name as the
-- template. Some approved templates have a live campaign behind them
-- (sendable), others don't (need a one-time campaign setup in AiSensy first).
-- has_live_campaign lets the broadcast composer warn the user before they
-- pick a template that AiSensy will reject with "Campaign does not exist".

ALTER TABLE whatsapp_templates
  ADD COLUMN has_live_campaign BOOLEAN NOT NULL DEFAULT FALSE;
