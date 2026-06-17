package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "leaderboard_entries")
@Getter
@Setter
@NoArgsConstructor
public class LeaderboardEntry extends TenantAwareEntity {

  @Column(name = "config_id", nullable = false)
  private UUID configId;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "cycle_start", nullable = false)
  private LocalDate cycleStart;

  @Column(nullable = false)
  private double score;

  @Column(nullable = false)
  private int rank;

  @Column(name = "previous_rank")
  private Integer previousRank;
}
