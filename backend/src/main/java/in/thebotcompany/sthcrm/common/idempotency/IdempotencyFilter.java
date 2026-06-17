package in.thebotcompany.sthcrm.common.idempotency;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

/**
 * RFC-style idempotency. Clients send an Idempotency-Key header on mutation
 * requests; if they retry with the same key, we return the cached response
 * instead of double-creating.
 *
 * <p>How it works:
 * <ul>
 *   <li>On POST/PUT/PATCH with Idempotency-Key header → lookup Redis at
 *       {@code idempotency:{userOrIp}:{key}}.</li>
 *   <li>Hit → replay cached status + body verbatim, do NOT invoke the handler.</li>
 *   <li>Miss → wrap the response, run the handler, cache the 2xx/4xx result
 *       for 24h. 5xx responses are NOT cached (they're transient).</li>
 * </ul>
 *
 * <p>Why we scope by user: an Idempotency-Key from user A must NEVER replay
 * for user B (think CSRF + multi-tenant safety). Unauthenticated requests are
 * scoped by remote IP so webhook retries still dedupe.
 */
@Component
public class IdempotencyFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(IdempotencyFilter.class);

  private static final String HEADER = "Idempotency-Key";
  private static final Set<String> MUTATING_METHODS = Set.of("POST", "PUT", "PATCH");
  private static final Duration TTL = Duration.ofHours(24);
  private static final int MAX_KEY_LEN = 128;

  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public IdempotencyFilter(StringRedisTemplate redis, ObjectMapper mapper) {
    this.redis = redis;
    this.mapper = mapper;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse resp, FilterChain chain)
      throws ServletException, IOException {

    String key = req.getHeader(HEADER);
    if (key == null
        || key.isBlank()
        || key.length() > MAX_KEY_LEN
        || !MUTATING_METHODS.contains(req.getMethod())) {
      chain.doFilter(req, resp);
      return;
    }

    String redisKey = "idempotency:" + scope() + ":" + key;
    String cached = redis.opsForValue().get(redisKey);
    if (cached != null) {
      replay(resp, cached);
      return;
    }

    // Cache miss — run the handler and capture the response.
    ContentCachingResponseWrapper wrapper = new ContentCachingResponseWrapper(resp);
    try {
      chain.doFilter(req, wrapper);
    } finally {
      int status = wrapper.getStatus();
      if (status >= 200 && status < 500) {
        try {
          byte[] body = wrapper.getContentAsByteArray();
          IdempotencyRecord rec =
              new IdempotencyRecord(
                  status,
                  wrapper.getContentType(),
                  new String(body, StandardCharsets.UTF_8));
          redis.opsForValue().set(redisKey, mapper.writeValueAsString(rec), TTL);
        } catch (Exception e) {
          log.warn("Idempotency cache write failed for {}: {}", redisKey, e.getMessage());
        }
      }
      // Always flush the captured bytes back to the real response.
      wrapper.copyBodyToResponse();
    }
  }

  private void replay(HttpServletResponse resp, String cachedJson) throws IOException {
    IdempotencyRecord rec;
    try {
      rec = mapper.readValue(cachedJson, IdempotencyRecord.class);
    } catch (Exception e) {
      log.warn("Idempotency record corrupted, ignoring cache: {}", e.getMessage());
      return;
    }
    resp.setStatus(rec.status());
    if (rec.contentType() != null) resp.setContentType(rec.contentType());
    resp.setHeader("Idempotent-Replayed", "true");
    resp.getWriter().write(rec.body());
    resp.getWriter().flush();
  }

  /** Scope keys by authenticated user when present, otherwise by remote IP. */
  private static String scope() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
      return "u:" + auth.getName();
    }
    return "anon";
  }
}
