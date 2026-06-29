package in.thebotcompany.p2crm.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Instant;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

  private final JwtAuthenticationFilter jwtAuthenticationFilter;
  private final in.thebotcompany.p2crm.partner.security.ApiKeyAuthenticationFilter
      apiKeyAuthenticationFilter;
  private final in.thebotcompany.p2crm.common.idempotency.IdempotencyFilter idempotencyFilter;
  private final in.thebotcompany.p2crm.common.ratelimit.RateLimitFilter rateLimitFilter;
  private final ObjectMapper objectMapper;

  public SecurityConfig(
      JwtAuthenticationFilter jwtAuthenticationFilter,
      in.thebotcompany.p2crm.partner.security.ApiKeyAuthenticationFilter
          apiKeyAuthenticationFilter,
      in.thebotcompany.p2crm.common.idempotency.IdempotencyFilter idempotencyFilter,
      in.thebotcompany.p2crm.common.ratelimit.RateLimitFilter rateLimitFilter,
      ObjectMapper objectMapper) {
    this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    this.apiKeyAuthenticationFilter = apiKeyAuthenticationFilter;
    this.idempotencyFilter = idempotencyFilter;
    this.rateLimitFilter = rateLimitFilter;
    this.objectMapper = objectMapper;
  }

  /**
   * Disable auto-registration of IdempotencyFilter as a global servlet filter.
   * We add it to the Spring Security chain instead so it runs AFTER auth and
   * has access to the resolved user for cache-key scoping.
   */
  @Bean
  public org.springframework.boot.web.servlet.FilterRegistrationBean<
          in.thebotcompany.p2crm.common.idempotency.IdempotencyFilter>
      idempotencyFilterRegistration(
          in.thebotcompany.p2crm.common.idempotency.IdempotencyFilter filter) {
    org.springframework.boot.web.servlet.FilterRegistrationBean<
            in.thebotcompany.p2crm.common.idempotency.IdempotencyFilter>
        bean = new org.springframework.boot.web.servlet.FilterRegistrationBean<>(filter);
    bean.setEnabled(false);
    return bean;
  }

  @Bean
  public org.springframework.boot.web.servlet.FilterRegistrationBean<
          in.thebotcompany.p2crm.common.ratelimit.RateLimitFilter>
      rateLimitFilterRegistration(
          in.thebotcompany.p2crm.common.ratelimit.RateLimitFilter filter) {
    org.springframework.boot.web.servlet.FilterRegistrationBean<
            in.thebotcompany.p2crm.common.ratelimit.RateLimitFilter>
        bean = new org.springframework.boot.web.servlet.FilterRegistrationBean<>(filter);
    bean.setEnabled(false);
    return bean;
  }

  @Bean
  public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
    http.cors(cors -> cors.configurationSource(corsConfigurationSource()))
        .csrf(csrf -> csrf.disable())
        .sessionManagement(
            session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            auth ->
                auth.requestMatchers(
                        "/actuator/**",
                        "/api/v1/auth/**",
                        "/api/v1/webhooks/**",
                        "/assets/**",
                        "/swagger-ui/**",
                        "/v3/api-docs/**",
                        "/error")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .exceptionHandling(
            ex ->
                ex.authenticationEntryPoint(
                    (request, response, authException) -> {
                      ProblemDetail problem =
                          ProblemDetail.forStatusAndDetail(
                              HttpStatus.UNAUTHORIZED, "Authentication required");
                      problem.setTitle("Unauthorized");
                      problem.setProperty("timestamp", Instant.now());
                      response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                      response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                      response.getWriter().write(objectMapper.writeValueAsString(problem));
                    }))
        // Rate limit BEFORE auth: protects /auth/login from credential stuffing.
        .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
        // ApiKey first so an X-API-Key request never falls through to JWT
        // (and partners can't accidentally double-auth).
        .addFilterBefore(apiKeyAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
        .addFilterAfter(jwtAuthenticationFilter, apiKeyAuthenticationFilter.getClass())
        // Idempotency runs AFTER auth so cache keys are scoped to the
        // resolved user.
        .addFilterAfter(idempotencyFilter, JwtAuthenticationFilter.class);
    return http.build();
  }

  @Bean
  public CorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOriginPatterns(
        List.of(
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://192.168.20.110:3000",
            "https://192.168.20.110:3000",
            "https://app.sritirumalahousing.co.in",
            "https://*.sritirumalahousing.co.in",
            "http://3.108.79.185"));
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("*"));
    config.setAllowCredentials(true);
    config.setMaxAge(3600L);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", config);
    return source;
  }

  @Bean
  public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }
}
