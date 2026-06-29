package in.thebotcompany.p2crm.ai.roleplay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "coach_retry_attempts")
@Getter
@Setter
@NoArgsConstructor
public class CoachRetryAttempt {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "debrief_session_id", nullable = false, updatable = false)
  private UUID debriefSessionId;

  @Column(name = "original_roleplay_turn_id", nullable = false, updatable = false)
  private UUID originalRoleplayTurnId;

  @Column(name = "original_response", nullable = false, columnDefinition = "TEXT")
  private String originalResponse;

  @Column(name = "improved_response", nullable = false, columnDefinition = "TEXT")
  private String improvedResponse;

  @Column(name = "original_score", nullable = false)
  private int originalScore;

  @Column(name = "new_score", nullable = false)
  private int newScore;

  @Column(name = "improvement", nullable = false)
  private int improvement;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "improved_areas_json", columnDefinition = "JSONB")
  private String improvedAreasJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "remaining_issues_json", columnDefinition = "JSONB")
  private String remainingIssuesJson;

  @Column(name = "coach_feedback", columnDefinition = "TEXT")
  private String coachFeedback;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
