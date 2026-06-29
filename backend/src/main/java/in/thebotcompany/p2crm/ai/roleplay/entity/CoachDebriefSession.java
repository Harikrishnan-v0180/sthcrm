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
@Table(name = "coach_debrief_sessions")
@Getter
@Setter
@NoArgsConstructor
public class CoachDebriefSession {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "roleplay_session_id", nullable = false, updatable = false)
  private UUID roleplaySessionId;

  @Column(name = "employee_id", nullable = false, updatable = false)
  private UUID employeeId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private CoachDebriefStatus status = CoachDebriefStatus.CREATED;

  @Column(name = "selected_weak_turn_id")
  private UUID selectedWeakTurnId;

  @Column(name = "language_code", nullable = false, length = 10)
  private String languageCode = "en-IN";

  @Enumerated(EnumType.STRING)
  @Column(name = "current_stage", nullable = false, length = 30)
  private CoachStage currentStage = CoachStage.OPENING;

  @Column(name = "asked_questions_json", columnDefinition = "TEXT")
  private String askedQuestionsJson;

  /** Number of reflection questions asked for the current weak-turn cycle. Reset on stage advance. */
  @Column(name = "reflection_count", nullable = false)
  private int reflectionCount = 0;

  // Voice profile copied from the source roleplay session at debrief-creation time.
  // These are never returned to the browser and never accepted from the browser.
  @Column(name = "coach_voice_provider", length = 20)
  private String coachVoiceProvider;

  @Column(name = "coach_voice_model", length = 50)
  private String coachVoiceModel;

  @Column(name = "coach_voice_speaker", length = 50)
  private String coachVoiceSpeaker;

  @Column(name = "coach_voice_language", length = 10)
  private String coachVoiceLanguage;

  @Column(name = "coach_voice_pace")
  private Double coachVoicePace;

  @Column(name = "coach_voice_audio_codec", length = 10)
  private String coachVoiceAudioCodec;

  // SESSION = copied from roleplay session; TENANT_DEFAULT = fallback when session
  // had no stored voice; OVERRIDE = admin changed it manually.
  @Column(name = "voice_profile_source", length = 30)
  private String voiceProfileSource;

  @Column(name = "started_at")
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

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
