package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import in.thebotcompany.sthcrm.gamification.enums.StreakType;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "executive_streaks")
@Getter
@Setter
@NoArgsConstructor
public class ExecutiveStreak extends TenantAwareEntity {

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Enumerated(EnumType.STRING)
  @Column(name = "streak_type", nullable = false, length = 20)
  private StreakType streakType;

  @Column(name = "current_count", nullable = false)
  private int currentCount;

  @Column(name = "longest_count", nullable = false)
  private int longestCount;

  @Column(name = "last_activity_date")
  private LocalDate lastActivityDate;
}
