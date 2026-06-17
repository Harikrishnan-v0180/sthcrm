package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "executive_achievements")
@Getter
@Setter
@NoArgsConstructor
public class ExecutiveAchievement extends TenantAwareEntity {

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "threshold_id", nullable = false)
  private UUID thresholdId;

  @Column(name = "unlocked_at", nullable = false)
  private Instant unlockedAt;

  @Column(name = "current_value", nullable = false)
  private int currentValue;
}
