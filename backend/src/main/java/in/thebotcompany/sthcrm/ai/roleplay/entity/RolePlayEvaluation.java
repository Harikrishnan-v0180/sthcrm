package in.thebotcompany.sthcrm.ai.roleplay.entity;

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
@Table(name = "roleplay_evaluations")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayEvaluation {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "session_id", nullable = false, updatable = false)
  private UUID sessionId;

  /** Final score after compliance caps. Null for FAILED evaluations. */
  @Column(name = "overall_score")
  private Integer overallScore;

  /** Raw sum of all category scores before any compliance cap. */
  @Column(name = "rubric_score")
  private Integer rubricScore;

  /** Explanation when compliance cap lowered overallScore below rubricScore. */
  @Column(name = "score_adjustment_reason", columnDefinition = "TEXT")
  private String scoreAdjustmentReason;

  @Enumerated(EnumType.STRING)
  @Column(name = "performance_band", length = 30)
  private PerformanceBand performanceBand;

  /** Maps to summary column — renamed in Java to avoid shadowing Object.summary. */
  @Column(name = "summary", columnDefinition = "TEXT")
  private String overallSummary;

  @Column(name = "primary_strength", columnDefinition = "TEXT")
  private String primaryStrength;

  @Column(name = "primary_improvement", columnDefinition = "TEXT")
  private String primaryImprovement;

  @Column(name = "compliance_status", length = 25)
  private String complianceStatus = "PASS";

  /** Non-null for FAILED evaluations; describes why evaluation could not complete. */
  @Column(name = "failure_code", length = 50)
  private String failureCode;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "strengths_json", columnDefinition = "JSONB")
  private String strengthsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "improvements_json", columnDefinition = "JSONB")
  private String improvementsJson;

  // Legacy columns kept for potential analytics queries; not populated in v2 flow.
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "missed_questions_json", columnDefinition = "JSONB")
  private String missedQuestionsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "incorrect_statements_json", columnDefinition = "JSONB")
  private String incorrectStatementsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "better_responses_json", columnDefinition = "JSONB")
  private String betterResponsesJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "qualification_analysis_json", columnDefinition = "JSONB")
  private String qualificationAnalysisJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "project_knowledge_analysis_json", columnDefinition = "JSONB")
  private String projectKnowledgeAnalysisJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "objection_analysis_json", columnDefinition = "JSONB")
  private String objectionAnalysisJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "metrics_json", columnDefinition = "JSONB")
  private String metricsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "next_practice_json", columnDefinition = "JSONB")
  private String nextPracticeJson;

  @Column(name = "model_name", length = 120)
  private String modelName;

  @Column(name = "model_version", length = 80)
  private String modelVersion;

  @Column(name = "prompt_version", length = 60)
  private String promptVersion;

  @Column(name = "evaluated_at")
  private Instant evaluatedAt;

  @Column(name = "updated_at")
  private Instant updatedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
