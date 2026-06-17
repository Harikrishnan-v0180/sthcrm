package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "leaderboard_configs")
@Getter
@Setter
@NoArgsConstructor
public class LeaderboardConfig extends TenantAwareEntity {

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private LeaderboardMetric metric;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private LeaderboardCycle cycle;

  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;
}
