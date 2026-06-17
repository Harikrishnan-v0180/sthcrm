package in.thebotcompany.sthcrm.partner.service;

import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.partner.dto.CreatePartnerKeyRequest;
import in.thebotcompany.sthcrm.partner.dto.PartnerApiKeyResponse;
import in.thebotcompany.sthcrm.partner.dto.PartnerApiKeyWithSecretResponse;
import in.thebotcompany.sthcrm.partner.entity.PartnerApiKey;
import in.thebotcompany.sthcrm.partner.repo.PartnerApiKeyRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PartnerApiKeyService {

  private static final Logger log = LoggerFactory.getLogger(PartnerApiKeyService.class);
  private static final String KEY_PREFIX = "sth_live_";
  /** ~256 bits of entropy in the random tail. */
  private static final int RANDOM_BYTES = 32;

  private final PartnerApiKeyRepository repo;
  private final SecureRandom random = new SecureRandom();

  public PartnerApiKeyService(PartnerApiKeyRepository repo) {
    this.repo = repo;
  }

  /** Returns the raw key in the response — shown ONCE, never retrievable again. */
  @Transactional
  public PartnerApiKeyWithSecretResponse create(
      CreatePartnerKeyRequest req, UUID createdByUserId) {
    byte[] buf = new byte[RANDOM_BYTES];
    random.nextBytes(buf);
    String raw = KEY_PREFIX + HexFormat.of().formatHex(buf);

    PartnerApiKey k = new PartnerApiKey();
    k.setName(req.name());
    k.setKeyHash(sha256(raw));
    // First 12 chars of the key (prefix + 4 of random) so admins can identify
    // the key visually without exposing enough entropy to brute-force.
    k.setKeyPrefix(raw.substring(0, Math.min(12, raw.length())));
    k.setActsAsUserId(
        req.actsAsUserId() != null ? req.actsAsUserId() : createdByUserId);
    if (req.scopes() != null && req.scopes().length > 0) {
      k.setScopes(req.scopes());
    }
    if (req.rateLimitPerMin() != null && req.rateLimitPerMin() > 0) {
      k.setRateLimitPerMin(req.rateLimitPerMin());
    }
    k.setCreatedByUserId(createdByUserId);
    k.setExpiresAt(req.expiresAt());
    k = repo.save(k);

    log.info(
        "Minted partner API key {} for tenant {}, acting as {}, created by {}",
        k.getId(),
        k.getTenantId(),
        k.getActsAsUserId(),
        createdByUserId);
    return PartnerApiKeyWithSecretResponse.of(k, raw);
  }

  @Transactional(readOnly = true)
  public List<PartnerApiKeyResponse> list() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return repo
        .findByTenantIdAndRevokedAtIsNullOrderByCreatedAtDesc(tenantId)
        .stream()
        .map(PartnerApiKeyResponse::of)
        .toList();
  }

  @Transactional
  public void revoke(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    PartnerApiKey k =
        repo.findById(id)
            .filter(x -> x.getTenantId().equals(tenantId))
            .orElseThrow(() -> new AiException("Key not found", HttpStatus.NOT_FOUND));
    if (k.getRevokedAt() == null) {
      k.setRevokedAt(Instant.now());
      repo.save(k);
      log.info("Revoked partner API key {}", id);
    }
  }

  /**
   * Look up a presented raw key. Returns the entity if valid, present, not
   * revoked, and not expired. Updates last_used_at on a hit.
   */
  @Transactional
  public Optional<PartnerApiKey> verifyAndTouch(String rawKey) {
    if (rawKey == null || rawKey.isBlank() || !rawKey.startsWith(KEY_PREFIX)) {
      return Optional.empty();
    }
    Optional<PartnerApiKey> maybe = repo.findByKeyHash(sha256(rawKey));
    if (maybe.isEmpty()) return Optional.empty();
    PartnerApiKey k = maybe.get();
    if (k.getRevokedAt() != null) return Optional.empty();
    if (k.getExpiresAt() != null && k.getExpiresAt().isBefore(Instant.now())) {
      return Optional.empty();
    }
    k.setLastUsedAt(Instant.now());
    repo.save(k);
    return Optional.of(k);
  }

  private static String sha256(String s) {
    try {
      MessageDigest md = MessageDigest.getInstance("SHA-256");
      byte[] hash = md.digest(s.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash);
    } catch (NoSuchAlgorithmException e) {
      // SHA-256 is in every JDK; this never trips in practice.
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }
}
