package in.thebotcompany.sthcrm.ai.analysis.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "call_ai_analyses")
@Getter
@Setter
@NoArgsConstructor
public class CallAiAnalysis extends TenantAwareEntity {

  @Column(name = "call_log_id", nullable = false)
  private UUID callLogId;

  @Column(name = "transcript_id", nullable = false)
  private UUID transcriptId;

  @Column(name = "summary_text", nullable = false, columnDefinition = "TEXT")
  private String summaryText;

  @Enumerated(EnumType.STRING)
  @Column(name = "customer_intent", length = 30)
  private CustomerIntent customerIntent;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "key_questions", columnDefinition = "JSONB")
  private String keyQuestionsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "key_objections", columnDefinition = "JSONB")
  private String keyObjectionsJson;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "agreed_next_steps", columnDefinition = "JSONB")
  private String agreedNextStepsJson;

  @Column(name = "suggested_disposition", length = 30)
  private String suggestedDisposition;

  @Column(name = "suggested_next_action", columnDefinition = "TEXT")
  private String suggestedNextAction;

  @Column(name = "quality_score")
  private Integer qualityScore;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "quality_breakdown_json", columnDefinition = "JSONB")
  private String qualityBreakdownJson;

  @Enumerated(EnumType.STRING)
  @Column(name = "llm_provider", nullable = false, length = 30)
  private LlmProvider llmProvider = LlmProvider.mock;

  @Column(name = "llm_model", length = 50)
  private String llmModel;

  @Column(name = "llm_cost_paise")
  private Integer llmCostPaise;

  @Column(name = "edited_by_user_id")
  private UUID editedByUserId;

  @Column(name = "edited_at")
  private Instant editedAt;
}
