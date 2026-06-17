package in.thebotcompany.sthcrm.visits.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "site_visits")
@Getter
@Setter
@NoArgsConstructor
public class SiteVisit extends TenantAwareEntity {

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Column(name = "scheduled_at", nullable = false)
  private Instant scheduledAt;

  @Column(name = "duration_minutes", nullable = false)
  private int durationMinutes = 60;

  @Column(name = "assigned_executive_user_id", nullable = false)
  private UUID assignedExecutiveUserId;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "assisting_user_ids", columnDefinition = "uuid[]")
  private List<UUID> assistingUserIds;

  @Column(name = "transport_required", nullable = false)
  private boolean transportRequired;

  @Column(name = "pickup_location")
  private String pickupLocation;

  @Column(name = "pickup_time")
  private Instant pickupTime;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private VisitStatus status = VisitStatus.scheduled;

  @Column(name = "attendees_expected")
  private Integer attendeesExpected;

  @Column(name = "attendees_actual")
  private Integer attendeesActual;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "units_shown", columnDefinition = "uuid[]")
  private List<UUID> unitsShown;

  @Column(name = "customer_feedback_text")
  private String customerFeedbackText;

  @Column(name = "customer_rating")
  private Integer customerRating;

  @Column(name = "internal_notes")
  private String internalNotes;

  @Enumerated(EnumType.STRING)
  @Column(length = 30)
  private VisitOutcome outcome;

  @Column(name = "next_action")
  private String nextAction;

  @Column(name = "next_action_date")
  private LocalDate nextActionDate;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Column(name = "archived_at")
  private Instant archivedAt;
}
