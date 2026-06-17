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
@Table(name = "whatsapp_broadcasts")
@Getter
@Setter
@NoArgsConstructor
public class WhatsAppBroadcast extends TenantAwareEntity {

  @Column(nullable = false, length = 180)
  private String name;

  @Column(name = "template_name", nullable = false, length = 255)
  private String templateName;

  @Column(name = "media_url", length = 2048)
  private String mediaUrl;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "lead_ids_json", nullable = false, columnDefinition = "JSONB")
  private String leadIdsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "variables_json", columnDefinition = "JSONB")
  private String variablesJson;

  @Column(name = "scheduled_at")
  private Instant scheduledAt;

  @Column(name = "started_at")
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private BroadcastStatus status = BroadcastStatus.scheduled;

  @Column(name = "total_count", nullable = false)
  private int totalCount;

  @Column(name = "sent_count", nullable = false)
  private int sentCount;

  @Column(name = "skipped_count", nullable = false)
  private int skippedCount;

  @Column(name = "failed_count", nullable = false)
  private int failedCount;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "errors_json", columnDefinition = "JSONB")
  private String errorsJson;

  @Column(name = "created_by_user_id")
  private UUID createdByUserId;
}
