package in.thebotcompany.sthcrm.ai.transcription.service;

import in.thebotcompany.sthcrm.ai.dto.AnalysisEvent;
import in.thebotcompany.sthcrm.ai.dto.TranscriptionEvent;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.ai.transcription.dto.CallTranscriptResponse;
import in.thebotcompany.sthcrm.ai.transcription.dto.SttResult;
import in.thebotcompany.sthcrm.ai.transcription.entity.CallTranscript;
import in.thebotcompany.sthcrm.ai.transcription.entity.TranscriptionStatus;
import in.thebotcompany.sthcrm.ai.transcription.repo.CallTranscriptRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import in.thebotcompany.sthcrm.telephony.service.S3Service;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TranscriptionService {

  private static final Logger log = LoggerFactory.getLogger(TranscriptionService.class);

  private final CallTranscriptRepository transcriptRepository;
  private final CallLogRepository callLogRepository;
  private final SttProviderClient sttProviderClient;
  private final TranscriptionEventPublisher eventPublisher;
  private final S3Service s3Service;

  public TranscriptionService(
      CallTranscriptRepository transcriptRepository,
      CallLogRepository callLogRepository,
      SttProviderClient sttProviderClient,
      TranscriptionEventPublisher eventPublisher,
      S3Service s3Service) {
    this.transcriptRepository = transcriptRepository;
    this.callLogRepository = callLogRepository;
    this.sttProviderClient = sttProviderClient;
    this.eventPublisher = eventPublisher;
    this.s3Service = s3Service;
  }

  /**
   * Max transcription attempts before we mark the call permanently failed.
   * Anything past this lands in TranscriptionStatus.failed and stays there —
   * an admin can pick it up manually.
   */
  private static final int MAX_ATTEMPTS = 2;

  /**
   * Process one transcription job. Returns void so the caller doesn't depend
   * on the result — the success branch publishes an AnalysisEvent which
   * triggers the next stage of the pipeline.
   *
   * <p>Previously this re-threw the underlying Whisper/Deepgram exception,
   * which rolled back the surrounding @Transactional and lost the
   * retry-count increment. The next consumer pass then saw retry_count=0
   * and re-queued forever — the prod logs showed 2,000+ failures per minute
   * against stale mock URLs. Now we swallow the exception, persist the new
   * status + retry count in the transaction that just completed, and let
   * the consumer ack the message cleanly.
   */
  @Transactional
  public void processTranscription(UUID callLogId, UUID tenantId) {
    CallLog callLog =
        callLogRepository
            .findById(callLogId)
            .orElseThrow(() -> new AiException("Call not found", HttpStatus.NOT_FOUND));

    Optional<CallTranscript> existing =
        transcriptRepository.findByCallLogIdAndDeletedAtIsNull(callLogId);
    if (existing.isPresent()) {
      log.info("Transcript already exists for callLogId={}", callLogId);
      return;
    }

    callLog.setTranscriptionStatus(TranscriptionStatus.processing);
    callLogRepository.save(callLog);

    try {
      String audioUrl = s3Service.resolveRecordingUrl(callLog.getRecordingUrl());
      SttResult result =
          sttProviderClient.transcribe(audioUrl, callLog.getRecordingDurationSeconds());

      CallTranscript transcript = new CallTranscript();
      transcript.setTenantId(tenantId);
      transcript.setCallLogId(callLogId);
      transcript.setTranscriptText(result.transcriptText());
      transcript.setLanguageDetected(result.languageDetected());
      transcript.setConfidenceScore(result.confidenceScore());
      transcript.setSpeakerSegmentsJson(result.speakerSegmentsJson());
      transcript.setSttProvider(sttProviderClient.getProvider());
      transcript.setSttDurationSeconds(result.durationSeconds());
      transcript.setSttCostPaise(result.costPaise());

      transcript = transcriptRepository.save(transcript);

      callLog.setTranscriptionStatus(TranscriptionStatus.completed);
      callLogRepository.save(callLog);

      eventPublisher.publishAnalysisRequest(
          new AnalysisEvent(callLogId, transcript.getId(), tenantId));

      log.info("Transcription completed for callLogId={}", callLogId);
    } catch (Exception e) {
      int retryCount =
          callLog.getTranscriptionRetryCount() != null
              ? callLog.getTranscriptionRetryCount()
              : 0;
      int newCount = retryCount + 1;
      callLog.setTranscriptionRetryCount(newCount);

      if (newCount >= MAX_ATTEMPTS) {
        callLog.setTranscriptionStatus(TranscriptionStatus.failed);
        callLogRepository.save(callLog);
        log.error(
            "Transcription permanently failed for callLogId={} after {} attempts: {}",
            callLogId,
            newCount,
            e.getMessage());
      } else {
        callLog.setTranscriptionStatus(TranscriptionStatus.pending);
        callLogRepository.save(callLog);
        log.warn(
            "Transcription attempt {}/{} failed for callLogId={}, requeuing: {}",
            newCount,
            MAX_ATTEMPTS,
            callLogId,
            e.getMessage());
        eventPublisher.publishTranscriptionRequest(
            new TranscriptionEvent(
                callLogId,
                tenantId,
                callLog.getRecordingUrl(),
                callLog.getRecordingDurationSeconds()));
      }
      // Don't re-throw — the consumer would log it twice, and the retry
      // count is now safely committed in this transaction.
    }
  }

  @Transactional(readOnly = true)
  public CallTranscriptResponse getTranscriptByCallId(UUID callId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    callLogRepository
        .findByIdAndTenantId(callId, tenantId)
        .orElseThrow(() -> new AiException("Call not found", HttpStatus.NOT_FOUND));

    CallTranscript transcript =
        transcriptRepository
            .findByCallLogIdAndDeletedAtIsNull(callId)
            .orElseThrow(
                () -> new AiException("Transcript not available", HttpStatus.NOT_FOUND));

    return CallTranscriptResponse.fromEntity(transcript);
  }
}
