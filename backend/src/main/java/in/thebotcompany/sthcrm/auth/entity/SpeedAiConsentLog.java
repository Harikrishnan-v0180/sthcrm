package in.thebotcompany.sthcrm.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "speed_ai_consent_log")
@Getter
@Setter
@NoArgsConstructor
public class SpeedAiConsentLog {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "user_id", nullable = false, updatable = false)
  private UUID userId;

  @Column(name = "consent_at", nullable = false, updatable = false)
  private Instant consentAt;

  @Column(name = "version", nullable = false, length = 50)
  private String version = "speed_ai_consent_v1";

  @Column(name = "ip_address", length = 45)
  private String ipAddress;

  @Column(name = "user_agent")
  private String userAgent;

  @PrePersist
  protected void onCreate() {
    if (this.consentAt == null) {
      this.consentAt = Instant.now();
    }
  }
}
