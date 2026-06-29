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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "roleplay_sessions")
@Getter
@Setter
@NoArgsConstructor
public class RolePlaySession {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "employee_id", nullable = false, updatable = false)
  private UUID employeeId;

  @Column(name = "project_id", nullable = false, updatable = false)
  private UUID projectId;

  @Column(name = "scenario_id", nullable = false, updatable = false)
  private UUID scenarioId;

  @Column(name = "persona_id", nullable = false, updatable = false)
  private UUID personaId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private RolePlayDifficulty difficulty = RolePlayDifficulty.INTERMEDIATE;

  @Column(name = "language_code", nullable = false, length = 10)
  private String languageCode = "en-IN";

  @Enumerated(EnumType.STRING)
  @Column(name = "avatar_gender", nullable = false, length = 10)
  private AvatarGender avatarGender = AvatarGender.MALE;

  @Column(name = "avatar_asset_key", length = 120)
  private String avatarAssetKey;

  @Enumerated(EnumType.STRING)
  @Column(name = "conversation_start_mode", nullable = false, length = 20)
  private ConversationStartMode conversationStartMode = ConversationStartMode.AI_STARTS;

  @Column(name = "maximum_duration_seconds", nullable = false)
  private int maximumDurationSeconds = 1800;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private RolePlayStatus status = RolePlayStatus.CREATED;

  @Column(name = "started_at")
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Enumerated(EnumType.STRING)
  @Column(name = "evaluation_status", nullable = false, length = 20)
  private EvaluationStatus evaluationStatus = EvaluationStatus.PENDING;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Column(name = "deleted_at")
  private Instant deletedAt;

  /** Structured conversation state: answered topics, asked topics, goal progress, etc. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "conversation_state_json", columnDefinition = "JSONB")
  private String conversationStateJson;

  // TTS voice resolved server-side on first synthesis call and persisted here
  // so the same voice is reused for all subsequent turns (including coach debrief).
  // The frontend never controls these fields.
  @Column(name = "tts_provider", length = 20)
  private String ttsProvider;

  @Column(name = "tts_model", length = 50)
  private String ttsModel;

  @Column(name = "tts_speaker", length = 50)
  private String ttsSpeaker;

  @Column(name = "tts_language", length = 10)
  private String ttsLanguage;

  @Column(name = "tts_pace")
  private Double ttsPace;

  @Column(name = "tts_audio_codec", length = 10)
  private String ttsAudioCodec;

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
