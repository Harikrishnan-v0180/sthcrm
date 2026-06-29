package in.thebotcompany.p2crm.config;

import in.thebotcompany.p2crm.auth.service.JwtService;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

  private final JwtService jwtService;

  public JwtAuthenticationFilter(JwtService jwtService) {
    this.jwtService = jwtService;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    try {
      String token = null;
      String authHeader = request.getHeader("Authorization");
      if (authHeader != null && authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7);
      } else {
        // SSE clients cannot send headers — accept token as query param on the live endpoint only
        String path = request.getServletPath();
        if (path.endsWith("/dashboard/intelligence/live")) {
          token = request.getParameter("token");
        }
      }
      if (token != null) {
        final String finalToken = token;
        jwtService
            .validateToken(finalToken)
            .ifPresent(
                claims -> {
                  String tokenType = jwtService.extractTokenType(claims);
                  if ("access".equals(tokenType)) {
                    setSecurityContext(claims);
                  }
                });
      }
      filterChain.doFilter(request, response);
    } finally {
      TenantContextHolder.clear();
    }
  }

  private void setSecurityContext(Claims claims) {
    UUID userId = jwtService.extractUserId(claims);
    UUID tenantId = jwtService.extractTenantId(claims);
    String role = jwtService.extractRole(claims);

    TenantContextHolder.setTenantId(tenantId);

    List<SimpleGrantedAuthority> authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));

    UsernamePasswordAuthenticationToken auth =
        new UsernamePasswordAuthenticationToken(userId, null, authorities);
    SecurityContextHolder.getContext().setAuthentication(auth);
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
