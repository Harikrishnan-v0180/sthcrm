package in.thebotcompany.sthcrm.telephony.service;

import in.thebotcompany.sthcrm.ai.dto.TranscriptionEvent;
import in.thebotcompany.sthcrm.ai.transcription.entity.TranscriptionStatus;
import in.thebotcompany.sthcrm.ai.transcription.service.TranscriptionEventPublisher;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.service.LeadScoringEventPublisher;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.telephony.dto.CallDispositionRequest;
import in.thebotcompany.sthcrm.telephony.dto.CallLogResponse;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallRequest;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResponse;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResult;
import in.thebotcompany.sthcrm.telephony.dto.TelephonyWebhookEvent;
import in.thebotcompany.sthcrm.telephony.entity.CallDirection;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import in.thebotcompany.sthcrm.telephony.entity.RecordingStatus;
import in.thebotcompany.sthcrm.telephony.entity.TelephonyProvider;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.web.multipart.MultipartFile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TelephonyService {

  private static final Logger log = LoggerFactory.getLogger(TelephonyService.class);

  private static final List<String> ALLOWED_AUDIO_EXTENSIONS =
      List.of("mp3", "m4a", "wav", "ogg", "webm", "mp4", "aac");
  private static final long MAX_FILE_SIZE = 25L * 1024 * 1024;

  private final CallLogRepository callLogRepository;
  private final LeadRepository leadRepository;
  private final UserRepository userRepository;
  private final TelephonyProviderClient providerClient;
  private final NotificationEventPublisher notificationEventPublisher;
  private final TranscriptionEventPublisher transcriptionEventPublisher;
  private final LeadScoringEventPublisher scoringEventPublisher;
  private final S3Service s3Service;
  private final String webhookBaseUrl;

  public TelephonyService(
      CallLogRepository callLogRepository,
      LeadRepository leadRepository,
      UserRepository userRepository,
      TelephonyProviderClient providerClient,
      NotificationEventPublisher notificationEventPublisher,
      TranscriptionEventPublisher transcriptionEventPublisher,
      LeadScoringEventPublisher scoringEventPublisher,
      S3Service s3Service,
      @Value("${app.telephony.webhook-base-url:http://localhost:8080}") String webhookBaseUrl) {
    this.callLogRepository = callLogRepository;
    this.leadRepository = leadRepository;
    this.userRepository = userRepository;
    this.providerClient = providerClient;
    this.notificationEventPublisher = notificationEventPublisher;
    this.transcriptionEventPublisher = transcriptionEventPublisher;
    this.scoringEventPublisher = scoringEventPublisher;
    this.s3Service = s3Service;
    this.webhookBaseUrl = webhookBaseUrl;
  }

  @Transactional
  public ClickToCallResponse clickToCall(ClickToCallRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    // Two valid request shapes:
    //  1) Legacy lead-scoped call — request.leadId() set, we look up the Lead.
    //  2) Generic contact call — request.contactType/contactId/contactName set,
    //     no Lead lookup, no Lead state mutation.
    Lead lead = null;
    String contactType = request.contactType();
    UUID contactId = request.contactId();
    String contactName = request.contactName();

    if (request.leadId() != null) {
      lead =
          leadRepository
              .findByIdAndTenantId(request.leadId(), tenantId)
              .orElseThrow(
                  () -> new TelephonyException("Lead not found", HttpStatus.NOT_FOUND));
      // Default contact_type/id/name to the lead so the dialer can show
      // a consistent header for every call_log row.
      if (contactType == null) contactType = "lead";
      if (contactId == null) contactId = lead.getId();
      if (contactName == null) contactName = lead.getFullName();
    } else if (contactId == null || contactType == null) {
      throw new TelephonyException(
          "Either leadId or (contactType + contactId) is required", HttpStatus.BAD_REQUEST);
    }

    CallLog callLog = new CallLog();
    callLog.setTenantId(tenantId);
    callLog.setLeadId(request.leadId());
    callLog.setContactType(contactType);
    callLog.setContactId(contactId);
    callLog.setContactName(contactName);
    callLog.setExecutiveUserId(currentUserId);
    callLog.setDirection(CallDirection.outbound);
    callLog.setCustomerPhone(request.customerPhone());
    callLog.setExecutivePhone(request.executivePhone());
    callLog.setProvider(providerClient.getProvider());
    callLog.setStatus(CallStatus.initiated);
    callLog.setInitiatedAt(Instant.now());
    callLog = callLogRepository.save(callLog);

    String callbackUrl = webhookBaseUrl + "/api/v1/webhooks/telephony/exotel/status";
    ClickToCallResult result =
        providerClient.initiateCall(request.executivePhone(), request.customerPhone(), callbackUrl);

    if (result.success()) {
      callLog.setProviderCallId(result.providerCallId());
      callLogRepository.save(callLog);

      // Only update lead.lastContactedAt for lead-scoped calls.
      if (lead != null) {
        lead.setLastContactedAt(Instant.now());
        leadRepository.save(lead);
      }

      if (providerClient instanceof MockTelephonyProviderClient mockClient) {
        mockClient.simulateCallLifecycle(callLog.getId());
      }

      return new ClickToCallResponse(
          callLog.getId(), callLog.getStatus(), result.providerCallId(), result.message());
    } else {
      callLog.setStatus(CallStatus.failed);
      callLogRepository.save(callLog);
      throw new TelephonyException(
          "Call initiation failed: " + result.message(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Transactional
  public CallLogResponse setDisposition(
      UUID callId, CallDispositionRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    CallLog callLog =
        callLogRepository
            .findByIdAndTenantId(callId, tenantId)
            .orElseThrow(
                () -> new TelephonyException("Call not found", HttpStatus.NOT_FOUND));

    if (!callLog.getExecutiveUserId().equals(currentUserId)) {
      throw new TelephonyException(
          "You can only set disposition on your own calls", HttpStatus.FORBIDDEN);
    }

    callLog.setDisposition(request.disposition());
    callLog.setDispositionNotes(request.dispositionNotes());

    if (callLog.getStatus() == CallStatus.connected
        || callLog.getStatus() == CallStatus.completed) {
      callLog.setStatus(CallStatus.completed);
      if (callLog.getEndedAt() == null) {
        callLog.setEndedAt(Instant.now());
      }
    }

    callLog = callLogRepository.save(callLog);

    if (callLog.getLeadId() != null) {
      notificationEventPublisher.publish(
          new NotificationEvent(
              tenantId,
              callLog.getExecutiveUserId(),
              NotificationType.CALL_COMPLETED,
              "Call completed with disposition: " + request.disposition().name(),
              null,
              "lead",
              callLog.getLeadId()));

      scoringEventPublisher.publish(
          new LeadScoringEvent(tenantId, callLog.getLeadId(), "call_disposition_set"));
    }

    return toResponse(callLog);
  }

  @Transactional(readOnly = true)
  public Page<CallLogResponse> listCalls(
      UUID leadId,
      UUID executiveUserId,
      CallDirection direction,
      CallStatus status,
      Instant dateFrom,
      Instant dateTo,
      Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return callLogRepository
        .findByTenantFiltered(
            tenantId,
            leadId,
            executiveUserId,
            direction != null ? direction.name() : null,
            status != null ? status.name() : null,
            dateFrom,
            dateTo,
            pageable)
        .map(this::toResponse);
  }

  @Transactional(readOnly = true)
  public CallLogResponse getCall(UUID callId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    CallLog callLog =
        callLogRepository
            .findByIdAndTenantId(callId, tenantId)
            .orElseThrow(
                () -> new TelephonyException("Call not found", HttpStatus.NOT_FOUND));
    return toResponse(callLog);
  }

  @Transactional(readOnly = true)
  public List<CallLogResponse> getCallsByLead(UUID leadId) {
    return callLogRepository.findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public String getRecordingUrl(UUID callId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    CallLog callLog =
        callLogRepository
            .findByIdAndTenantId(callId, tenantId)
            .orElseThrow(
                () -> new TelephonyException("Call not found", HttpStatus.NOT_FOUND));

    if (callLog.getRecordingUrl() == null
        || callLog.getRecordingStatus() != RecordingStatus.available) {
      throw new TelephonyException("Recording not available", HttpStatus.NOT_FOUND);
    }

    return s3Service.resolveRecordingUrl(callLog.getRecordingUrl());
  }

  @Transactional
  public CallLogResponse uploadRecording(
      MultipartFile file,
      UUID leadId,
      String customerPhone,
      CallDirection direction,
      Integer durationSeconds,
      String notes,
      UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(
                () -> new TelephonyException("Lead not found", HttpStatus.NOT_FOUND));

    if (file.isEmpty()) {
      throw new TelephonyException("Recording file is required", HttpStatus.BAD_REQUEST);
    }
    if (file.getSize() > MAX_FILE_SIZE) {
      throw new TelephonyException("File size exceeds 25 MB limit", HttpStatus.BAD_REQUEST);
    }

    String extension = extractExtension(file.getOriginalFilename());
    if (!ALLOWED_AUDIO_EXTENSIONS.contains(extension)) {
      throw new TelephonyException(
          "Unsupported audio format: " + extension
              + ". Supported: mp3, m4a, wav, ogg, webm, mp4, aac",
          HttpStatus.BAD_REQUEST);
    }

    CallLog callLog = new CallLog();
    callLog.setTenantId(tenantId);
    callLog.setLeadId(leadId);
    callLog.setExecutiveUserId(currentUserId);
    callLog.setDirection(direction);
    callLog.setCustomerPhone(customerPhone);
    callLog.setProvider(TelephonyProvider.manual_upload);
    callLog.setStatus(CallStatus.completed);
    callLog.setDurationSeconds(durationSeconds);
    callLog.setInitiatedAt(Instant.now());
    callLog.setEndedAt(Instant.now());
    callLog.setRecordingStatus(RecordingStatus.pending);
    callLog.setUploadNotes(notes);
    callLog = callLogRepository.save(callLog);

    if (s3Service.isEnabled()) {
      try {
        String s3Key =
            s3Service.uploadRecording(
                callLog.getId().toString(),
                extension,
                file.getBytes(),
                file.getContentType() != null ? file.getContentType() : "audio/mpeg");
        String recordingUrl = "s3://" + s3Service.getBucket() + "/" + s3Key;
        callLog.setRecordingUrl(recordingUrl);
        callLog.setRecordingStatus(RecordingStatus.available);
      } catch (Exception e) {
        log.error("Failed to upload recording to S3 for callLog={}", callLog.getId(), e);
        callLog.setRecordingStatus(RecordingStatus.failed);
        callLogRepository.save(callLog);
        throw new TelephonyException(
            "Failed to upload recording: " + e.getMessage(),
            HttpStatus.INTERNAL_SERVER_ERROR);
      }
    } else {
      log.warn("S3 not enabled — recording stored locally is not supported. "
          + "Enable S3 for production use.");
      callLog.setRecordingStatus(RecordingStatus.failed);
      callLogRepository.save(callLog);
      throw new TelephonyException(
          "S3 storage is not enabled. Set AWS_S3_ENABLED=true.", HttpStatus.BAD_REQUEST);
    }

    callLog.setRecordingDurationSeconds(durationSeconds);
    callLog.setTranscriptionStatus(TranscriptionStatus.pending);
    callLog = callLogRepository.save(callLog);

    lead.setLastContactedAt(Instant.now());
    leadRepository.save(lead);

    transcriptionEventPublisher.publishTranscriptionRequest(
        new TranscriptionEvent(
            callLog.getId(),
            callLog.getTenantId(),
            callLog.getRecordingUrl(),
            callLog.getRecordingDurationSeconds()));

    log.info("Manual recording uploaded, transcription triggered: callLog={}", callLog.getId());

    scoringEventPublisher.publish(
        new LeadScoringEvent(tenantId, leadId, "manual_recording_uploaded"));

    return toResponse(callLog);
  }

  private String extractExtension(String filename) {
    if (filename == null) {
      return "mp3";
    }
    int dotIndex = filename.lastIndexOf('.');
    if (dotIndex < 0) {
      return "mp3";
    }
    return filename.substring(dotIndex + 1).toLowerCase();
  }

  @Transactional
  public void processWebhookStatus(TelephonyWebhookEvent event) {
    CallLog callLog = resolveCallLog(event);
    if (callLog == null) {
      log.warn(
          "Webhook status event for unknown call: providerCallId={}", event.providerCallId());
      return;
    }

    switch (event.eventType()) {
      case "ringing" -> callLog.setStatus(CallStatus.ringing);
      case "connected" -> {
        callLog.setStatus(CallStatus.connected);
        callLog.setConnectedAt(Instant.now());
      }
      case "completed" -> {
        callLog.setStatus(CallStatus.completed);
        callLog.setEndedAt(Instant.now());
        if (callLog.getConnectedAt() != null) {
          long duration =
              (callLog.getEndedAt().toEpochMilli() - callLog.getConnectedAt().toEpochMilli())
                  / 1000;
          callLog.setDurationSeconds((int) duration);
        }
      }
      case "busy" -> callLog.setStatus(CallStatus.busy);
      case "no_answer" -> callLog.setStatus(CallStatus.no_answer);
      case "failed" -> callLog.setStatus(CallStatus.failed);
      default -> log.warn("Unknown webhook event type: {}", event.eventType());
    }

    callLogRepository.save(callLog);
    log.info("Webhook status processed: callLog={}, eventType={}", callLog.getId(),
        event.eventType());
  }

  @Transactional
  public void processWebhookRecording(TelephonyWebhookEvent event) {
    CallLog callLog = resolveCallLog(event);
    if (callLog == null) {
      log.warn(
          "Webhook recording event for unknown call: providerCallId={}", event.providerCallId());
      return;
    }

    callLog.setRecordingUrl(event.rawPayload());
    callLog.setRecordingStatus(RecordingStatus.available);
    callLog.setTranscriptionStatus(TranscriptionStatus.pending);
    callLogRepository.save(callLog);

    transcriptionEventPublisher.publishTranscriptionRequest(
        new TranscriptionEvent(
            callLog.getId(),
            callLog.getTenantId(),
            callLog.getRecordingUrl(),
            callLog.getRecordingDurationSeconds()));
    log.info("Webhook recording processed, transcription triggered: callLog={}", callLog.getId());
  }

  private CallLog resolveCallLog(TelephonyWebhookEvent event) {
    if (event.callLogId() != null) {
      return callLogRepository.findById(event.callLogId()).orElse(null);
    }
    return callLogRepository
        .findByProviderCallIdAndDeletedAtIsNull(event.providerCallId())
        .orElse(null);
  }

  private CallLogResponse toResponse(CallLog c) {
    String leadDisplayId = null;
    String leadName = null;
    String executiveName = null;

    if (c.getLeadId() != null) {
      Lead lead = leadRepository.findById(c.getLeadId()).orElse(null);
      if (lead != null) {
        leadDisplayId = lead.getDisplayId();
        leadName = lead.getFullName();
      }
    }

    User user = userRepository.findById(c.getExecutiveUserId()).orElse(null);
    if (user != null) {
      executiveName = user.getFullName();
    }

    return CallLogResponse.fromEntity(c, leadDisplayId, leadName, executiveName);
  }
}
