package in.thebotcompany.sthcrm.dashboard.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "morning_briefs")
@Getter
@Setter
@NoArgsConstructor
public class MorningBrief {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "user_id", nullable = false, updatable = false)
  private UUID userId;

  @Column(name = "brief_date", nullable = false)
  private LocalDate briefDate;

  @Column(name = "visits_today", nullable = false)
  private int visitsToday;

  @Column(name = "tasks_due", nullable = false)
  private int tasksDue;

  @Column(name = "hot_leads", nullable = false)
  private int hotLeads;

  @Column(name = "overdue_followups", nullable = false)
  private int overdueFollowups;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "summary_json", columnDefinition = "JSONB")
  private String summaryJson;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
