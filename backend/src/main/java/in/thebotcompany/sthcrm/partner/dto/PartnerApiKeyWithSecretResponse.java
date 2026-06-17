package in.thebotcompany.sthcrm.partner.dto;

import in.thebotcompany.sthcrm.partner.entity.PartnerApiKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/**
 * Returned ONLY on key creation. {@code key} is the raw secret — show it once,
 * tell the caller to copy it now, and never return it again.
 */
public record PartnerApiKeyWithSecretResponse(
    UUID id,
    String name,
    String key,
    String keyPrefix,
    UUID actsAsUserId,
    List<String> scopes,
    int rateLimitPerMin,
    Instant createdAt,
    Instant expiresAt) {

  public static PartnerApiKeyWithSecretResponse of(PartnerApiKey k, String raw) {
    return new PartnerApiKeyWithSecretResponse(
        k.getId(),
        k.getName(),
        raw,
        k.getKeyPrefix(),
        k.getActsAsUserId(),
        Arrays.asList(k.getScopes()),
        k.getRateLimitPerMin(),
        k.getCreatedAt(),
        k.getExpiresAt());
  }
}
