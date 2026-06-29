package in.thebotcompany.p2crm.ai.roleplay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "coach_debrief_turns")
@Getter
@Setter
@NoArgsConstructor
public class CoachDebriefTurn {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "debrief_session_id", nullable = false, updatable = false)
  private UUID debriefSessionId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private CoachSpeaker speaker;

  @Enumerated(EnumType.STRING)
  @Column(name = "turn_type", nullable = false, length = 30)
  private CoachTurnType turnType;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String text;

  @Column(name = "related_roleplay_turn_id")
  private UUID relatedRoleplayTurnId;

  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  @Column(name = "idempotency_key", length = 64)
  private String idempotencyKey;

  /** EvaluationCategory.name() the employee asked about in this turn, or null. */
  @Column(name = "requested_category", length = 40)
  private String requestedCategory;

  /** CoachReply.coachIntent value, persisted for UI rendering and analytics. */
  @Column(name = "coach_intent", length = 40)
  private String coachIntent;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
