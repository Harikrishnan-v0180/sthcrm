package in.thebotcompany.sthcrm.whatsapp.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "whatsapp_templates")
@Getter
@Setter
@NoArgsConstructor
public class WhatsAppTemplate extends TenantAwareEntity {

  @Column(nullable = false, length = 255)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private TemplateCategory category;

  @Column(nullable = false, length = 10)
  private String language = "en";

  @Column(name = "body_text", nullable = false, columnDefinition = "TEXT")
  private String bodyText;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "variables_json", columnDefinition = "JSONB")
  private String variablesJson;

  @Enumerated(EnumType.STRING)
  @Column(name = "meta_status", nullable = false, length = 20)
  private TemplateMetaStatus metaStatus = TemplateMetaStatus.draft;

  @Column(name = "meta_template_id", length = 255)
  private String metaTemplateId;

  @Column(name = "has_live_campaign", nullable = false)
  private boolean hasLiveCampaign = false;

  @Column(name = "submitted_at")
  private Instant submittedAt;

  @Column(name = "approved_at")
  private Instant approvedAt;
}
