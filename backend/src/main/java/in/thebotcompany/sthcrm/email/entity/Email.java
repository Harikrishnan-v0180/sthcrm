package in.thebotcompany.sthcrm.email.entity;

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
@Table(name = "emails")
@Getter
@Setter
@NoArgsConstructor
public class Email extends TenantAwareEntity {

  @Column(name = "lead_id")
  private UUID leadId;

  @Column(name = "executive_user_id")
  private UUID executiveUserId;

  @Column(name = "to_email", nullable = false, length = 320)
  private String toEmail;

  @Column(name = "from_email", nullable = false, length = 320)
  private String fromEmail;

  @Column(name = "from_name", length = 255)
  private String fromName;

  @Column(name = "reply_to", length = 320)
  private String replyTo;

  @Column(nullable = false, length = 998)
  private String subject;

  @Column(name = "html_body", nullable = false, columnDefinition = "TEXT")
  private String htmlBody;

  @Column(name = "text_body", columnDefinition = "TEXT")
  private String textBody;

  @Column(name = "template_id")
  private UUID templateId;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "template_variables_json", columnDefinition = "JSONB")
  private String templateVariablesJson;

  @Column(name = "provider_message_id", length = 255)
  private String providerMessageId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private EmailStatus status = EmailStatus.queued;

  @Column(name = "sent_at")
  private Instant sentAt;

  @Column(name = "delivered_at")
  private Instant deliveredAt;

  @Column(name = "opened_at")
  private Instant openedAt;

  @Column(name = "clicked_at")
  private Instant clickedAt;

  @Column(name = "bounced_at")
  private Instant bouncedAt;

  @Column(name = "failed_reason", columnDefinition = "TEXT")
  private String failedReason;

  @Column(name = "open_count")
  private int openCount = 0;

  @Column(name = "click_count")
  private int clickCount = 0;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private EmailProvider provider = EmailProvider.mock;
}
