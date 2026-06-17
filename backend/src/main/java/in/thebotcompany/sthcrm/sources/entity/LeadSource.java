package in.thebotcompany.sthcrm.sources.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "lead_sources")
@Getter
@Setter
@NoArgsConstructor
public class LeadSource extends TenantAwareEntity {

  @Column(nullable = false)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private SourceType type;

  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;

  @Column(name = "webhook_token", nullable = false, unique = true)
  private UUID webhookToken = UUID.randomUUID();

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "field_mapping_json", columnDefinition = "JSONB")
  private String fieldMappingJson;

  @Enumerated(EnumType.STRING)
  @Column(name = "default_assignee_rule", nullable = false, length = 30)
  private AssigneeRule defaultAssigneeRule = AssigneeRule.round_robin;
}
