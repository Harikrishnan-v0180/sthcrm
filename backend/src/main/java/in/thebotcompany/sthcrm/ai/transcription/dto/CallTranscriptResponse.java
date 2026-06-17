package in.thebotcompany.sthcrm.ai.transcription.dto;

import in.thebotcompany.sthcrm.ai.transcription.entity.CallTranscript;
import in.thebotcompany.sthcrm.ai.transcription.entity.SttProvider;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record CallTranscriptResponse(
    UUID id,
    UUID callLogId,
    String transcriptText,
    String languageDetected,
    BigDecimal confidenceScore,
    String speakerSegmentsJson,
    SttProvider sttProvider,
    Integer sttDurationSeconds,
    Integer sttCostPaise,
    Instant createdAt) {

  public static CallTranscriptResponse fromEntity(CallTranscript t) {
    return new CallTranscriptResponse(
        t.getId(),
        t.getCallLogId(),
        t.getTranscriptText(),
        t.getLanguageDetected(),
        t.getConfidenceScore(),
        t.getSpeakerSegmentsJson(),
        t.getSttProvider(),
        t.getSttDurationSeconds(),
        t.getSttCostPaise(),
        t.getCreatedAt());
  }
}
