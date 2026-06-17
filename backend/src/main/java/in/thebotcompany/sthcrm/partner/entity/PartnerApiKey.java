package in.thebotcompany.sthcrm.partner.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "partner_api_keys")
@Getter
@Setter
@NoArgsConstructor
public class PartnerApiKey extends TenantAwareEntity {

  @Column(nullable = false, length = 120)
  private String name;

  /** SHA-256 hex of the raw key. We never store the raw key itself. */
  @Column(name = "key_hash", nullable = false, length = 64)
  private String keyHash;

  /** First 8-10 chars of the raw key, shown in admin UI for identification. */
  @Column(name = "key_prefix", nullable = false, length = 12)
  private String keyPrefix;

  @Column(name = "acts_as_user_id", nullable = false)
  private UUID actsAsUserId;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "scopes", columnDefinition = "text[]", nullable = false)
  private String[] scopes = new String[] {"read", "write"};

  @Column(name = "rate_limit_per_min", nullable = false)
  private int rateLimitPerMin = 60;

  @Column(name = "created_by_user_id", nullable = false)
  private UUID createdByUserId;

  @Column(name = "last_used_at")
  private Instant lastUsedAt;

  @Column(name = "expires_at")
  private Instant expiresAt;

  @Column(name = "revoked_at")
  private Instant revokedAt;
}
