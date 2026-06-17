package in.thebotcompany.sthcrm.common.ratelimit;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Redis-backed fixed-window rate limiter. Hits per (rule, client) per window
 * are counted with {@code INCR} + {@code EXPIRE}; over-limit requests return
 * 429 + Retry-After.
 *
 * <p>"Client" is the authenticated user when available, otherwise the remote
 * IP. We deliberately rate-limit unauthenticated traffic harder (auth login,
 * forgot-password, webhooks) — that's where abuse usually starts.
 *
 * <p>Fixed-window over sliding-window: simpler, cheaper, accurate enough for
 * the traffic shapes we're protecting against (credential stuffing, webhook
 * floods, accidental client retry loops).
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

  /**
   * Order matters: first match wins. Keep specific paths above broad ones.
   * Limits are deliberately tight on auth — real users hit login ~once,
   * password-reset ~rare.
   */
  private static final List<Rule> RULES =
      List.of(
          new Rule("login", "/api/v1/auth/login", 5, Duration.ofMinutes(1)),
          new Rule(
              "forgot-password",
              "/api/v1/auth/forgot-password",
              3,
              Duration.ofMinutes(1)),
          new Rule("auth-refresh", "/api/v1/auth/refresh", 30, Duration.ofMinutes(1)),
          new Rule("webhooks", "/api/v1/webhooks/", 100, Duration.ofMinutes(1)));

  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public RateLimitFilter(StringRedisTemplate redis, ObjectMapper mapper) {
    this.redis = redis;
    this.mapper = mapper;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse resp, FilterChain chain)
      throws ServletException, IOException {

    Rule rule = matchRule(req.getRequestURI());
    if (rule == null) {
      chain.doFilter(req, resp);
      return;
    }

    String key = "ratelimit:" + rule.name + ":" + clientId(req);
    Long count;
    try {
      count = redis.opsForValue().increment(key);
      if (count != null && count == 1L) {
        redis.expire(key, rule.window);
      }
    } catch (Exception e) {
      // Fail open on Redis errors — better to serve traffic than DoS ourselves.
      log.warn("Rate-limit redis error, allowing request: {}", e.getMessage());
      chain.doFilter(req, resp);
      return;
    }

    if (count != null && count > rule.limit) {
      reject(resp, rule);
      return;
    }

    chain.doFilter(req, resp);
  }

  private void reject(HttpServletResponse resp, Rule rule) throws IOException {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.TOO_MANY_REQUESTS,
            "Too many requests on " + rule.name + ". Try again in a moment.");
    problem.setTitle("Rate limit exceeded");
    problem.setProperty("timestamp", Instant.now());
    problem.setProperty("retryAfterSeconds", rule.window.getSeconds());

    resp.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
    resp.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    resp.setHeader("Retry-After", String.valueOf(rule.window.getSeconds()));
    resp.getWriter().write(mapper.writeValueAsString(problem));
  }

  private static Rule matchRule(String uri) {
    for (Rule r : RULES) {
      if (uri.startsWith(r.pathPrefix)) return r;
    }
    return null;
  }

  /**
   * Client identity for the limiter. We respect X-Forwarded-For (set by nginx)
   * because the raw remote addr is the proxy. Falls back to the socket peer.
   */
  private static String clientId(HttpServletRequest req) {
    String xff = req.getHeader("X-Forwarded-For");
    if (xff != null && !xff.isBlank()) {
      int comma = xff.indexOf(',');
      return comma == -1 ? xff.trim() : xff.substring(0, comma).trim();
    }
    String ip = req.getRemoteAddr();
    return ip == null ? "unknown" : ip;
  }

  private record Rule(String name, String pathPrefix, int limit, Duration window) {}
}
