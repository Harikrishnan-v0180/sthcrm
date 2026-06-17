package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import in.thebotcompany.sthcrm.gamification.enums.StreakType;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "streak_quotas")
@Getter
@Setter
@NoArgsConstructor
public class StreakQuota extends TenantAwareEntity {

  @Enumerated(EnumType.STRING)
  @Column(name = "streak_type", nullable = false, length = 20)
  private StreakType streakType;

  @Column(name = "daily_quota", nullable = false)
  private int dailyQuota = 10;
}
