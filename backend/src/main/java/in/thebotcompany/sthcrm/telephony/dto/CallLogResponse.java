package in.thebotcompany.sthcrm.telephony.dto;

import in.thebotcompany.sthcrm.ai.transcription.entity.TranscriptionStatus;
import in.thebotcompany.sthcrm.telephony.entity.CallDirection;
import in.thebotcompany.sthcrm.telephony.entity.CallDisposition;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import in.thebotcompany.sthcrm.telephony.entity.RecordingStatus;
import in.thebotcompany.sthcrm.telephony.entity.TelephonyProvider;
import java.time.Instant;
import java.util.UUID;

public record CallLogResponse(
    UUID id,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    String contactType,
    UUID contactId,
    String contactName,
    UUID executiveUserId,
    String executiveName,
    CallDirection direction,
    Instant initiatedAt,
    Instant connectedAt,
    Instant endedAt,
    Integer durationSeconds,
    Integer ringSeconds,
    String customerPhone,
    String executivePhone,
    String dialerDid,
    CallStatus status,
    CallDisposition disposition,
    String dispositionNotes,
    String recordingUrl,
    RecordingStatus recordingStatus,
    Integer recordingDurationSeconds,
    TelephonyProvider provider,
    String providerCallId,
    Integer costPaise,
    TranscriptionStatus transcriptionStatus,
    Integer transcriptionRetryCount,
    Instant createdAt,
    Instant updatedAt) {

  public static CallLogResponse fromEntity(
      CallLog c, String leadDisplayId, String leadName, String executiveName) {
    return new CallLogResponse(
        c.getId(),
        c.getLeadId(),
        leadDisplayId,
        leadName,
        c.getContactType(),
        c.getContactId(),
        c.getContactName(),
        c.getExecutiveUserId(),
        executiveName,
        c.getDirection(),
        c.getInitiatedAt(),
        c.getConnectedAt(),
        c.getEndedAt(),
        c.getDurationSeconds(),
        c.getRingSeconds(),
        c.getCustomerPhone(),
        c.getExecutivePhone(),
        c.getDialerDid(),
        c.getStatus(),
        c.getDisposition(),
        c.getDispositionNotes(),
        c.getRecordingUrl(),
        c.getRecordingStatus(),
        c.getRecordingDurationSeconds(),
        c.getProvider(),
        c.getProviderCallId(),
        c.getCostPaise(),
        c.getTranscriptionStatus(),
        c.getTranscriptionRetryCount(),
        c.getCreatedAt(),
        c.getUpdatedAt());
  }
}
