package in.thebotcompany.sthcrm.telephony.service;

import in.thebotcompany.sthcrm.ai.dto.TranscriptionEvent;
import in.thebotcompany.sthcrm.ai.transcription.entity.TranscriptionStatus;
import in.thebotcompany.sthcrm.ai.transcription.service.TranscriptionEventPublisher;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResult;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import in.thebotcompany.sthcrm.telephony.entity.RecordingStatus;
import in.thebotcompany.sthcrm.telephony.entity.TelephonyProvider;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.telephony.provider", havingValue = "mock", matchIfMissing = true)
public class MockTelephonyProviderClient implements TelephonyProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockTelephonyProviderClient.class);

  private final CallLogRepository callLogRepository;
  private final TranscriptionEventPublisher transcriptionEventPublisher;
  private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();

  public MockTelephonyProviderClient(
      CallLogRepository callLogRepository,
      TranscriptionEventPublisher transcriptionEventPublisher) {
    this.callLogRepository = callLogRepository;
    this.transcriptionEventPublisher = transcriptionEventPublisher;
  }

  @Override
  public ClickToCallResult initiateCall(String fromPhone, String toPhone, String callbackUrl) {
    String providerCallId = "MOCK-" + UUID.randomUUID();
    log.info("Mock call initiated: {} -> {}, providerCallId={}", fromPhone, toPhone, providerCallId);
    return new ClickToCallResult(providerCallId, true, "Mock call initiated");
  }

  public void simulateCallLifecycle(UUID callLogId) {
    scheduler.schedule(() -> updateStatus(callLogId, CallStatus.ringing), 1, TimeUnit.SECONDS);
    scheduler.schedule(() -> updateStatus(callLogId, CallStatus.connected), 3, TimeUnit.SECONDS);
    scheduler.schedule(() -> completeCall(callLogId), 8, TimeUnit.SECONDS);
  }

  @Transactional
  protected void updateStatus(UUID callLogId, CallStatus status) {
    try {
      callLogRepository
          .findById(callLogId)
          .ifPresent(
              call -> {
                call.setStatus(status);
                if (status == CallStatus.connected) {
                  call.setConnectedAt(Instant.now());
                }
                callLogRepository.save(call);
                log.info("Mock call {} status -> {}", callLogId, status);
              });
    } catch (Exception e) {
      log.warn("Mock status update failed for call {}: {}", callLogId, e.getMessage());
    }
  }

  @Transactional
  protected void completeCall(UUID callLogId) {
    try {
      callLogRepository
          .findById(callLogId)
          .ifPresent(
              call -> {
                call.setStatus(CallStatus.completed);
                call.setEndedAt(Instant.now());
                if (call.getConnectedAt() != null) {
                  long duration =
                      (call.getEndedAt().toEpochMilli() - call.getConnectedAt().toEpochMilli())
                          / 1000;
                  call.setDurationSeconds((int) duration);
                }
                call.setRecordingStatus(RecordingStatus.available);
                call.setRecordingUrl("https://mock-recordings.example.com/" + callLogId + ".mp3");
                call.setRecordingDurationSeconds(call.getDurationSeconds());
                call.setTranscriptionStatus(TranscriptionStatus.pending);
                callLogRepository.save(call);
                log.info("Mock call {} completed, duration={}s", callLogId, call.getDurationSeconds());

                transcriptionEventPublisher.publishTranscriptionRequest(
                    new TranscriptionEvent(
                        call.getId(),
                        call.getTenantId(),
                        call.getRecordingUrl(),
                        call.getRecordingDurationSeconds()));
              });
    } catch (Exception e) {
      log.warn("Mock call completion failed for {}: {}", callLogId, e.getMessage());
    }
  }

  @Override
  public TelephonyProvider getProvider() {
    return TelephonyProvider.mock;
  }
}
