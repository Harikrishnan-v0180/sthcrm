package in.thebotcompany.sthcrm.ai.transcription.dto;

import java.math.BigDecimal;

public record SttResult(
    String transcriptText,
    String languageDetected,
    BigDecimal confidenceScore,
    String speakerSegmentsJson,
    Integer durationSeconds,
    Integer costPaise) {}
