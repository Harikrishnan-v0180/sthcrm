package in.thebotcompany.sthcrm.whatsapp.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * One conversation summary — what the chat-inbox left rail shows per lead.
 * lastMessageDirection is "inbound" or "outbound" so the UI can prefix
 * outgoing previews with "You: ".
 */
public record WhatsAppConversationResponse(
    UUID leadId,
    String leadName,
    String leadDisplayId,
    String leadPhone,
    String leadStage,
    String lastMessage,
    String lastMessageDirection,
    Instant lastMessageAt) {}
