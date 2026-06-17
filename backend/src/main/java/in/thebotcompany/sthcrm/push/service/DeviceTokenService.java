package in.thebotcompany.sthcrm.push.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.push.dto.RegisterDeviceRequest;
import in.thebotcompany.sthcrm.push.entity.DeviceToken;
import in.thebotcompany.sthcrm.push.repo.DeviceTokenRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeviceTokenService {

  private final DeviceTokenRepository repo;

  public DeviceTokenService(DeviceTokenRepository repo) {
    this.repo = repo;
  }

  /**
   * Upsert a device token. If the token already exists for the user, bump
   * {@code lastSeenAt} and the app version; otherwise create a fresh row.
   * FCM tokens rotate (network change, app reinstall) so this is called on
   * every app launch.
   */
  @Transactional
  public void register(UUID userId, RegisterDeviceRequest req) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Optional<DeviceToken> existing =
        repo.findByTenantIdAndUserIdAndTokenAndDeletedAtIsNull(tenantId, userId, req.token());
    if (existing.isPresent()) {
      DeviceToken d = existing.get();
      d.setLastSeenAt(Instant.now());
      d.setPlatform(req.platform());
      if (req.appVersion() != null) d.setAppVersion(req.appVersion());
      repo.save(d);
      return;
    }
    DeviceToken d = new DeviceToken();
    d.setUserId(userId);
    d.setToken(req.token());
    d.setPlatform(req.platform());
    d.setAppVersion(req.appVersion());
    repo.save(d);
  }

  /** Soft-delete a token (logout, OS revocation, etc.) — derives tenant from context. */
  @Transactional
  public void unregister(UUID userId, String token) {
    unregister(TenantContextHolder.getTenantId(), userId, token);
  }

  /** Soft-delete with explicit tenant — for async callers that have no context. */
  @Transactional
  public void unregister(UUID tenantId, UUID userId, String token) {
    repo.softDelete(tenantId, userId, token);
  }

  /** Active tokens for the user — used by {@code FcmPushService} to dispatch. */
  @Transactional(readOnly = true)
  public List<DeviceToken> activeTokens(UUID tenantId, UUID userId) {
    return repo.findByTenantIdAndUserIdAndDeletedAtIsNull(tenantId, userId);
  }
}
