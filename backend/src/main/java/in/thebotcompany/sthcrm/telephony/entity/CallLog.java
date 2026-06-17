package in.thebotcompany.sthcrm.telephony.entity;

import in.thebotcompany.sthcrm.ai.transcription.entity.TranscriptionStatus;
import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "call_logs")
@Getter
@Setter
@NoArgsConstructor
public class CallLog extends TenantAwareEntity {

  @Column(name = "lead_id")
  private UUID leadId;

  // The dialer page supports calling any contact (lead / channel_partner /
  // user). When set, contactId points at one of those tables; integrity is
  // enforced by the service, not by an FK (since the target table varies).
  @Column(name = "contact_type", length = 20)
  private String contactType;

  @Column(name = "contact_id")
  private UUID contactId;

  @Column(name = "contact_name", length = 255)
  private String contactName;

  @Column(name = "executive_user_id", nullable = false)
  private UUID executiveUserId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CallDirection direction;

  @Column(name = "initiated_at")
  private Instant initiatedAt;

  @Column(name = "connected_at")
  private Instant connectedAt;

  @Column(name = "ended_at")
  private Instant endedAt;

  @Column(name = "duration_seconds")
  private Integer durationSeconds;

  @Column(name = "ring_seconds")
  private Integer ringSeconds;

  @Column(name = "customer_phone", nullable = false, length = 20)
  private String customerPhone;

  @Column(name = "executive_phone", length = 20)
  private String executivePhone;

  @Column(name = "dialer_did", length = 20)
  private String dialerDid;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private CallStatus status = CallStatus.initiated;

  @Enumerated(EnumType.STRING)
  @Column(length = 30)
  private CallDisposition disposition;

  @Column(name = "disposition_notes", columnDefinition = "TEXT")
  private String dispositionNotes;

  @Column(name = "recording_url", columnDefinition = "TEXT")
  private String recordingUrl;

  @Enumerated(EnumType.STRING)
  @Column(name = "recording_status", length = 20)
  private RecordingStatus recordingStatus = RecordingStatus.not_applicable;

  @Column(name = "recording_duration_seconds")
  private Integer recordingDurationSeconds;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private TelephonyProvider provider = TelephonyProvider.mock;

  @Column(name = "provider_call_id", length = 255)
  private String providerCallId;

  @Column(name = "cost_paise")
  private Integer costPaise;

  @Enumerated(EnumType.STRING)
  @Column(name = "transcription_status", length = 20)
  private TranscriptionStatus transcriptionStatus = TranscriptionStatus.none;

  @Column(name = "transcription_retry_count")
  private Integer transcriptionRetryCount = 0;

  @Column(name = "upload_notes", columnDefinition = "TEXT")
  private String uploadNotes;
}
