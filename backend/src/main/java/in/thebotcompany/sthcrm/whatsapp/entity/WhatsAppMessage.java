package in.thebotcompany.sthcrm.whatsapp.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "whatsapp_messages")
@Getter
@Setter
@NoArgsConstructor
public class WhatsAppMessage extends TenantAwareEntity {

  @Column(name = "lead_id")
  private UUID leadId;

  @Column(name = "executive_user_id")
  private UUID executiveUserId;

  @Column(name = "campaign_id")
  private UUID campaignId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private MessageDirection direction;

  @Enumerated(EnumType.STRING)
  @Column(name = "message_type", nullable = false, length = 20)
  private WhatsAppMessageType messageType = WhatsAppMessageType.text;

  @Column(columnDefinition = "TEXT")
  private String content;

  @Column(name = "template_name", length = 255)
  private String templateName;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "template_variables_json", columnDefinition = "JSONB")
  private String templateVariablesJson;

  @Column(name = "media_url", columnDefinition = "TEXT")
  private String mediaUrl;

  @Column(name = "media_type", length = 30)
  private String mediaType;

  @Column(name = "customer_phone", nullable = false, length = 20)
  private String customerPhone;

  @Column(name = "provider_message_id", length = 255)
  private String providerMessageId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WhatsAppMessageStatus status = WhatsAppMessageStatus.queued;

  @Column(name = "sent_at")
  private Instant sentAt;

  @Column(name = "delivered_at")
  private Instant deliveredAt;

  @Column(name = "read_at")
  private Instant readAt;

  @Column(name = "failed_reason", columnDefinition = "TEXT")
  private String failedReason;

  @Column(name = "cost_paise")
  private Integer costPaise;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WhatsAppProvider provider = WhatsAppProvider.mock;

  /**
   * AI-classified intent of an inbound message (interested, pricing_query,
   * site_visit_request, brochure_request, unsubscribe, other). Null for
   * outbound and for inbound messages we haven't classified yet.
   */
  @Column(length = 40)
  private String intent;

  /**
   * Draft reply suggested by Claude for the assigned executive to send. They
   * can copy it verbatim or edit before sending. Null for outbound and for
   * intents we don't auto-suggest a reply for (e.g. unsubscribe).
   */
  @Column(name = "suggested_reply", columnDefinition = "TEXT")
  private String suggestedReply;
}
