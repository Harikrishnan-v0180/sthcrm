package in.thebotcompany.sthcrm.whatsapp.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Partial-update payload for a WhatsApp template. Admin uses this to paste the
 * real body text from AiSensy so the broadcast composer can detect how many
 * variables a template needs.
 */
public record UpdateTemplateRequest(@NotBlank String bodyText) {}
