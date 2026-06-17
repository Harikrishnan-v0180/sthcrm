package in.thebotcompany.sthcrm.email.dto;

import in.thebotcompany.sthcrm.email.entity.Email;
import in.thebotcompany.sthcrm.email.entity.EmailProvider;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import java.time.Instant;
import java.util.UUID;

public record EmailResponse(
    UUID id,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    UUID executiveUserId,
    String executiveName,
    String toEmail,
    String fromEmail,
    String fromName,
    String replyTo,
    String subject,
    String htmlBody,
    String textBody,
    UUID templateId,
    String templateVariablesJson,
    String providerMessageId,
    EmailStatus status,
    Instant sentAt,
    Instant deliveredAt,
    Instant openedAt,
    Instant clickedAt,
    Instant bouncedAt,
    String failedReason,
    int openCount,
    int clickCount,
    EmailProvider provider,
    Instant createdAt,
    Instant updatedAt) {

  public static EmailResponse fromEntity(
      Email e, String leadDisplayId, String leadName, String executiveName) {
    return new EmailResponse(
        e.getId(),
        e.getLeadId(),
        leadDisplayId,
        leadName,
        e.getExecutiveUserId(),
        executiveName,
        e.getToEmail(),
        e.getFromEmail(),
        e.getFromName(),
        e.getReplyTo(),
        e.getSubject(),
        e.getHtmlBody(),
        e.getTextBody(),
        e.getTemplateId(),
        e.getTemplateVariablesJson(),
        e.getProviderMessageId(),
        e.getStatus(),
        e.getSentAt(),
        e.getDeliveredAt(),
        e.getOpenedAt(),
        e.getClickedAt(),
        e.getBouncedAt(),
        e.getFailedReason(),
        e.getOpenCount(),
        e.getClickCount(),
        e.getProvider(),
        e.getCreatedAt(),
        e.getUpdatedAt());
  }
}
