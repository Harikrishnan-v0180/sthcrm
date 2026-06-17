package in.thebotcompany.sthcrm.partner.security;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemContext;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.partner.entity.PartnerApiKey;
import in.thebotcompany.sthcrm.partner.service.PartnerApiKeyService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Accepts an {@code X-API-Key} header on any /api/v1/* request. If the key is
 * valid, it sets the SecurityContext as if the impersonated user had logged
 * in — same authorities, same tenant context — so the rest of the codebase
 * (@PreAuthorize, audit log, @AuthenticationPrincipal) works unchanged.
 *
 * <p>Runs before the JWT filter so a partner can never have both auth modes
 * active at the same time.
 */
@Component
public class ApiKeyAuthenticationFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(ApiKeyAuthenticationFilter.class);
  private static final String HEADER = "X-API-Key";

  private final PartnerApiKeyService apiKeyService;
  private final UserRepository userRepository;

  public ApiKeyAuthenticationFilter(
      PartnerApiKeyService apiKeyService, UserRepository userRepository) {
    this.apiKeyService = apiKeyService;
    this.userRepository = userRepository;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String rawKey = request.getHeader(HEADER);
    if (rawKey != null && !rawKey.isBlank()) {
      // Filters can't be AOP-proxied because OncePerRequestFilter has final
      // methods. Wrap the cross-tenant lookup manually instead.
      Optional<PartnerApiKey> maybe =
          SystemContext.runAsSystem(() -> apiKeyService.verifyAndTouch(rawKey));
      if (maybe.isPresent()) {
        PartnerApiKey k = maybe.get();
        Optional<User> user =
            SystemContext.runAsSystem(() -> userRepository.findById(k.getActsAsUserId()));
        if (user.isPresent()) {
          TenantContextHolder.setTenantId(k.getTenantId());
          SecurityContextHolder.getContext()
              .setAuthentication(
                  new UsernamePasswordAuthenticationToken(
                      user.get().getId(),
                      null,
                      List.of(new SimpleGrantedAuthority("ROLE_" + user.get().getRole().name()))));
        } else {
          log.warn(
              "API key {} (id={}) impersonates user {} which no longer exists",
              k.getKeyPrefix(),
              k.getId(),
              k.getActsAsUserId());
        }
      } else {
        // Invalid / revoked / expired key — fall through so the downstream
        // entry point returns the standard 401 ProblemDetail rather than us
        // crafting a separate error path.
        log.debug("Invalid X-API-Key presented (prefix snippet: {})",
            rawKey.length() > 12 ? rawKey.substring(0, 12) : rawKey);
      }
    }
    chain.doFilter(request, response);
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    String path = request.getServletPath();
    return path.startsWith("/api/v1/auth/")
        || path.startsWith("/api/v1/webhooks/")
        || path.startsWith("/actuator/")
        || path.startsWith("/swagger-ui/")
        || path.startsWith("/v3/api-docs");
  }
}
