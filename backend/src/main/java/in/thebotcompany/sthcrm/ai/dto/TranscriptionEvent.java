package in.thebotcompany.sthcrm.ai.dto;

import java.util.UUID;

public record TranscriptionEvent(
    UUID callLogId, UUID tenantId, String recordingUrl, Integer recordingDurationSeconds) {}
