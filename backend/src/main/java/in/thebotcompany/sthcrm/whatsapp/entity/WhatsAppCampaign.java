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
@Table(name = "whatsapp_campaigns")
@Getter
@Setter
@NoArgsConstructor
public class WhatsAppCampaign extends TenantAwareEntity {

  @Column(nullable = false, length = 255)
  private String name;

  @Column(name = "template_id")
  private UUID templateId;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "audience_filter_json", columnDefinition = "JSONB")
  private String audienceFilterJson;

  @Column(name = "audience_count")
  private Integer audienceCount;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CampaignStatus status = CampaignStatus.draft;

  @Column(name = "scheduled_at")
  private Instant scheduledAt;

  @Column(name = "started_at")
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Column(name = "stats_sent")
  private Integer statsSent = 0;

  @Column(name = "stats_delivered")
  private Integer statsDelivered = 0;

  @Column(name = "stats_read")
  private Integer statsRead = 0;

  @Column(name = "stats_replied")
  private Integer statsReplied = 0;

  @Column(name = "stats_failed")
  private Integer statsFailed = 0;

  @Column(name = "created_by_user_id", nullable = false)
  private UUID createdByUserId;
}
