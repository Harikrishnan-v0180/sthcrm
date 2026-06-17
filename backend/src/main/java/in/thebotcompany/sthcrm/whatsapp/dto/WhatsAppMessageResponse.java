package in.thebotcompany.sthcrm.whatsapp.dto;

import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppProvider;
import java.time.Instant;
import java.util.UUID;

public record WhatsAppMessageResponse(
    UUID id,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    UUID executiveUserId,
    String executiveName,
    UUID campaignId,
    MessageDirection direction,
    WhatsAppMessageType messageType,
    String content,
    String templateName,
    String templateVariablesJson,
    String mediaUrl,
    String mediaType,
    String customerPhone,
    String providerMessageId,
    WhatsAppMessageStatus status,
    Instant sentAt,
    Instant deliveredAt,
    Instant readAt,
    String failedReason,
    Integer costPaise,
    WhatsAppProvider provider,
    String intent,
    String suggestedReply,
    Instant createdAt,
    Instant updatedAt) {

  public static WhatsAppMessageResponse fromEntity(
      WhatsAppMessage m, String leadDisplayId, String leadName, String executiveName) {
    return new WhatsAppMessageResponse(
        m.getId(),
        m.getLeadId(),
        leadDisplayId,
        leadName,
        m.getExecutiveUserId(),
        executiveName,
        m.getCampaignId(),
        m.getDirection(),
        m.getMessageType(),
        m.getContent(),
        m.getTemplateName(),
        m.getTemplateVariablesJson(),
        m.getMediaUrl(),
        m.getMediaType(),
        m.getCustomerPhone(),
        m.getProviderMessageId(),
        m.getStatus(),
        m.getSentAt(),
        m.getDeliveredAt(),
        m.getReadAt(),
        m.getFailedReason(),
        m.getCostPaise(),
        m.getProvider(),
        m.getIntent(),
        m.getSuggestedReply(),
        m.getCreatedAt(),
        m.getUpdatedAt());
  }
}
