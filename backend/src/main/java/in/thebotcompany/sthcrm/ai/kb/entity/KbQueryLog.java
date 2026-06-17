package in.thebotcompany.sthcrm.ai.kb.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "kb_query_logs")
@Getter
@Setter
@NoArgsConstructor
public class KbQueryLog {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "query_text", nullable = false, columnDefinition = "TEXT")
  private String queryText;

  @Column(name = "answer_text", columnDefinition = "TEXT")
  private String answerText;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "source_chunks", columnDefinition = "JSONB")
  private String sourceChunksJson;

  @Column(name = "response_time_ms")
  private Integer responseTimeMs;

  @Column(name = "feedback", length = 10)
  private String feedback;

  @Column(name = "feedback_text", columnDefinition = "TEXT")
  private String feedbackText;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
