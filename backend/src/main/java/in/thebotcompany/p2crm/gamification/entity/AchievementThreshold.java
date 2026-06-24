package in.thebotcompany.p2crm.gamification.entity;

import in.thebotcompany.p2crm.common.entity.TenantAwareEntity;
import in.thebotcompany.p2crm.gamification.enums.AchievementTier;
import in.thebotcompany.p2crm.gamification.enums.LeaderboardMetric;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "achievement_thresholds")
@Getter
@Setter
@NoArgsConstructor
public class AchievementThreshold extends TenantAwareEntity {

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private LeaderboardMetric metric;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private AchievementTier tier;

  @Column(nullable = false)
  private int threshold;
}
