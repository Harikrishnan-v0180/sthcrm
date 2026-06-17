package in.thebotcompany.sthcrm.partner.dto;

import in.thebotcompany.sthcrm.partner.entity.PartnerApiKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

public record PartnerApiKeyResponse(
    UUID id,
    String name,
    String keyPrefix,
    UUID actsAsUserId,
    List<String> scopes,
    int rateLimitPerMin,
    Instant createdAt,
    Instant lastUsedAt,
    Instant expiresAt) {

  public static PartnerApiKeyResponse of(PartnerApiKey k) {
    return new PartnerApiKeyResponse(
        k.getId(),
        k.getName(),
        k.getKeyPrefix(),
        k.getActsAsUserId(),
        Arrays.asList(k.getScopes()),
        k.getRateLimitPerMin(),
        k.getCreatedAt(),
        k.getLastUsedAt(),
        k.getExpiresAt());
  }
}
