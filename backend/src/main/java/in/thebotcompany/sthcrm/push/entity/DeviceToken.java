package in.thebotcompany.sthcrm.push.entity;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "device_tokens")
@Getter
@Setter
@NoArgsConstructor
public class DeviceToken {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(nullable = false, length = 512)
  private String token;

  @Column(nullable = false, length = 16)
  private String platform;

  @Column(name = "app_version", length = 32)
  private String appVersion;

  @Column(name = "last_seen_at", nullable = false)
  private Instant lastSeenAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "deleted_at")
  private Instant deletedAt;

  @PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    if (this.createdAt == null) this.createdAt = now;
    if (this.lastSeenAt == null) this.lastSeenAt = now;
    if (this.tenantId == null) this.tenantId = TenantContextHolder.getTenantId();
  }
}
