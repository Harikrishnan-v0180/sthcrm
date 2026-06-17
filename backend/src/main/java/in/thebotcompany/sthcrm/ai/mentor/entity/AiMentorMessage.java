package in.thebotcompany.sthcrm.ai.mentor.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Data;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "ai_mentor_messages")
@Data
public class AiMentorMessage {

  @Id
  @Column(nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Column(name = "session_id", nullable = false)
  private UUID sessionId;

  @Column(nullable = false, length = 20)
  private String role; // "user" | "assistant"

  @Column(nullable = false, columnDefinition = "TEXT")
  private String content;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "tool_calls_json", columnDefinition = "JSONB")
  private String toolCallsJson;

  @Column(length = 80)
  private String model;

  private Integer turns;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();
}
