package in.thebotcompany.sthcrm.auth.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

  private final SecretKey signingKey;
  private final Duration accessTokenExpiry;
  private final Duration refreshTokenExpiry;

  public JwtService(
      @Value("${app.jwt.secret}") String secret,
      @Value("${app.jwt.access-expiry-hours}") long accessExpiryHours,
      @Value("${app.jwt.refresh-expiry-days}") long refreshExpiryDays) {
    this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    this.accessTokenExpiry = Duration.ofHours(accessExpiryHours);
    this.refreshTokenExpiry = Duration.ofDays(refreshExpiryDays);
  }

  /** Generate access token containing user_id, tenant_id, role, team_id only (no PII). */
  public String generateAccessToken(User user) {
    Instant now = Instant.now();
    Instant expiry = now.plus(accessTokenExpiry);

    var builder =
        Jwts.builder()
            .subject(user.getId().toString())
            .claim("tenant_id", user.getTenantId().toString())
            .claim("role", user.getRole().name())
            .claim("type", "access")
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiry))
            .signWith(signingKey);

    if (user.getTeamId() != null) {
      builder.claim("team_id", user.getTeamId().toString());
    }

    return builder.compact();
  }

  /** Generate refresh token with minimal claims. */
  public String generateRefreshToken(User user) {
    Instant now = Instant.now();
    Instant expiry = now.plus(refreshTokenExpiry);

    return Jwts.builder()
        .subject(user.getId().toString())
        .claim("tenant_id", user.getTenantId().toString())
        .claim("type", "refresh")
        .issuedAt(Date.from(now))
        .expiration(Date.from(expiry))
        .signWith(signingKey)
        .compact();
  }

  /** Get the access token expiry instant from now. */
  public Instant getAccessTokenExpiry() {
    return Instant.now().plus(accessTokenExpiry);
  }

  /** Validate and parse a token. Returns empty if invalid or expired. */
  public Optional<Claims> validateToken(String token) {
    try {
      Claims claims =
          Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
      return Optional.of(claims);
    } catch (JwtException | IllegalArgumentException e) {
      return Optional.empty();
    }
  }

  /** Extract user ID from validated claims. */
  public UUID extractUserId(Claims claims) {
    return UUID.fromString(claims.getSubject());
  }

  /** Extract tenant ID from validated claims. */
  public UUID extractTenantId(Claims claims) {
    return UUID.fromString(claims.get("tenant_id", String.class));
  }

  /** Extract role from validated claims. */
  public String extractRole(Claims claims) {
    return claims.get("role", String.class);
  }

  /** Extract token type from claims. */
  public String extractTokenType(Claims claims) {
    return claims.get("type", String.class);
  }

  /**
   * Generate a long-lived service token for machine-to-machine calls (e.g.
   * the Next.js portal proxy). The token is valid for 365 days and carries
   * the same claims as an access token so the existing JWT filter works
   * without changes. Only issue to users with role=PORTAL_SERVICE.
   */
  public String generatePortalServiceToken(User user) {
    Instant now = Instant.now();
    Instant expiry = now.plus(Duration.ofDays(365));

    var builder =
        Jwts.builder()
            .subject(user.getId().toString())
            .claim("tenant_id", user.getTenantId().toString())
            .claim("role", user.getRole().name())
            .claim("type", "service")
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiry))
            .signWith(signingKey);

    return builder.compact();
  }
}
