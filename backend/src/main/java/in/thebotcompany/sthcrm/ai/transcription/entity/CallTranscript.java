package in.thebotcompany.sthcrm.ai.transcription.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "call_transcripts")
@Getter
@Setter
@NoArgsConstructor
public class CallTranscript extends TenantAwareEntity {

  @Column(name = "call_log_id", nullable = false)
  private UUID callLogId;

  @Column(name = "transcript_text", nullable = false, columnDefinition = "TEXT")
  private String transcriptText;

  @Column(name = "language_detected", length = 20)
  private String languageDetected;

  @Column(name = "confidence_score")
  private BigDecimal confidenceScore;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "speaker_segments_json", columnDefinition = "JSONB")
  private String speakerSegmentsJson;

  @Enumerated(EnumType.STRING)
  @Column(name = "stt_provider", nullable = false, length = 30)
  private SttProvider sttProvider = SttProvider.mock;

  @Column(name = "stt_duration_seconds")
  private Integer sttDurationSeconds;

  @Column(name = "stt_cost_paise")
  private Integer sttCostPaise;
}
