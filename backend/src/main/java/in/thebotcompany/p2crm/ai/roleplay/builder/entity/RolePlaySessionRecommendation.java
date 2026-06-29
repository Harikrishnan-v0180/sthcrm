package in.thebotcompany.p2crm.ai.roleplay.builder.entity;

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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "roleplay_session_recommendations")
@Getter
@Setter
@NoArgsConstructor
public class RolePlaySessionRecommendation {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "builder_run_id", nullable = false, updatable = false)
  private UUID builderRunId;

  @Column(name = "project_id")
  private UUID projectId;

  @Column(name = "scenario_id")
  private UUID scenarioId;

  @Column(name = "persona_id")
  private UUID personaId;

  @Column(name = "scenario_name", length = 200)
  private String scenarioName;

  @Column(name = "persona_name", length = 200)
  private String personaName;

  @Column(nullable = false, length = 20)
  private String difficulty = "INTERMEDIATE";

  @Column(name = "target_score", nullable = false)
  private int targetScore = 75;

  @Column(name = "required_compliance_score")
  private Integer requiredComplianceScore;

  @Column(name = "duration_seconds", nullable = false)
  private int durationSeconds = 600;

  @Column(name = "language_code", nullable = false, length = 10)
  private String languageCode = "en-IN";

  @Column(name = "avatar_gender", nullable = false, length = 10)
  private String avatarGender = "MALE";

  @Column(name = "tts_voice", length = 50)
  private String ttsVoice;

  @Column(name = "conversation_start_mode", nullable = false, length = 20)
  private String conversationStartMode = "AI_STARTS";

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "focus_areas_json", columnDefinition = "JSONB")
  private String focusAreasJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "expected_objections_json", columnDefinition = "JSONB")
  private String expectedObjectionsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "success_criteria_json", columnDefinition = "JSONB")
  private String successCriteriaJson;

  @Column(name = "primary_weakness_category", length = 40)
  private String primaryWeaknessCategory;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "explanation_json", columnDefinition = "JSONB")
  private String explanationJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "preview_json", columnDefinition = "JSONB")
  private String previewJson;

  @Column(name = "recommendation_status", nullable = false, length = 20)
  private String recommendationStatus = "READY";

  @Column(name = "modified_by")
  private UUID modifiedBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    this.createdAt = now;
    this.updatedAt = now;
  }

  @jakarta.persistence.PreUpdate
  protected void onUpdate() {
    this.updatedAt = Instant.now();
  }
}
