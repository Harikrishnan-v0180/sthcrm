package in.thebotcompany.sthcrm.workflow.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "workflow_rules")
@Getter
@Setter
@NoArgsConstructor
public class WorkflowRule extends TenantAwareEntity {

  @Column(nullable = false, length = 180)
  private String name;

  @Column(columnDefinition = "TEXT")
  private String description;

  @Column(name = "trigger_event", nullable = false, length = 60)
  private String triggerEvent;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "conditions_json", nullable = false, columnDefinition = "jsonb")
  private String conditionsJson = "[]";

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "actions_json", nullable = false, columnDefinition = "jsonb")
  private String actionsJson = "[]";

  @Column(nullable = false)
  private boolean enabled = true;

  @Column(name = "created_by_user_id", nullable = false)
  private UUID createdByUserId;

  @Column(name = "last_fired_at")
  private Instant lastFiredAt;

  @Column(name = "fire_count", nullable = false)
  private long fireCount = 0;
}
