package in.thebotcompany.sthcrm.auth.service;

import in.thebotcompany.sthcrm.auth.dto.*;
import in.thebotcompany.sthcrm.auth.entity.LoginHistory;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.LoginHistoryRepository;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.common.tenant.Tenant;
import in.thebotcompany.sthcrm.common.tenant.TenantRepository;
import io.jsonwebtoken.Claims;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@SystemBoundary
public class AuthService {

  private static final Logger log = LoggerFactory.getLogger(AuthService.class);

  private final UserRepository userRepository;
  private final TenantRepository tenantRepository;
  private final LoginHistoryRepository loginHistoryRepository;
  private final PasswordService passwordService;
  private final JwtService jwtService;
  private final LoginAttemptService loginAttemptService;
  private final OtpService otpService;

  public AuthService(
      UserRepository userRepository,
      TenantRepository tenantRepository,
      LoginHistoryRepository loginHistoryRepository,
      PasswordService passwordService,
      JwtService jwtService,
      LoginAttemptService loginAttemptService,
      OtpService otpService) {
    this.userRepository = userRepository;
    this.tenantRepository = tenantRepository;
    this.loginHistoryRepository = loginHistoryRepository;
    this.passwordService = passwordService;
    this.jwtService = jwtService;
    this.loginAttemptService = loginAttemptService;
    this.otpService = otpService;
  }

  @Transactional
  public LoginResponse login(LoginRequest request, String ipAddress, String userAgent) {
    Tenant tenant = resolveTenant(request.tenantCode());
    String attemptKey = loginAttemptService.buildKey(request.phone(), tenant.getId().toString());

    if (loginAttemptService.isLocked(attemptKey)) {
      logLoginAttempt(null, ipAddress, userAgent, false, "Account locked due to failed attempts");
      throw new AuthException("Account is temporarily locked. Try again later.");
    }

    User user = userRepository.findByPhoneAndTenantId(request.phone(), tenant.getId()).orElse(null);

    if (user == null) {
      loginAttemptService.recordFailedAttempt(attemptKey);
      logLoginAttempt(null, ipAddress, userAgent, false, "User not found");
      throw new AuthException("Invalid phone or password");
    }

    if (user.getStatus() != UserStatus.active) {
      logLoginAttempt(user.getId(), ipAddress, userAgent, false, "Account not active");
      throw new AuthException("Account is not active. Contact your administrator.");
    }

    if (!passwordService.matches(request.password(), user.getPasswordHash())) {
      boolean locked = loginAttemptService.recordFailedAttempt(attemptKey);
      String reason = locked ? "Wrong password — account now locked" : "Wrong password";
      logLoginAttempt(user.getId(), ipAddress, userAgent, false, reason);
      throw new AuthException("Invalid phone or password");
    }

    // Success
    loginAttemptService.resetAttempts(attemptKey);
    user.setLastLoginAt(Instant.now());
    userRepository.save(user);
    logLoginAttempt(user.getId(), ipAddress, userAgent, true, null);

    String accessToken = jwtService.generateAccessToken(user);
    String refreshToken = jwtService.generateRefreshToken(user);

    return new LoginResponse(
        accessToken,
        refreshToken,
        jwtService.getAccessTokenExpiry(),
        UserResponse.fromEntity(user));
  }

  public void requestOtp(OtpRequestDto request) {
    Tenant tenant = resolveTenant(request.tenantCode());
    User user =
        userRepository
            .findByPhoneAndTenantId(request.phone(), tenant.getId())
            .orElseThrow(() -> new AuthException("No account found with this phone number"));

    if (user.getStatus() != UserStatus.active) {
      throw new AuthException("Account is not active. Contact your administrator.");
    }

    otpService.generateOtp(request.phone(), tenant.getId().toString());
  }

  @Transactional
  public LoginResponse verifyOtp(OtpVerifyRequest request, String ipAddress, String userAgent) {
    Tenant tenant = resolveTenant(request.tenantCode());

    boolean valid =
        otpService.validateOtp(request.phone(), tenant.getId().toString(), request.otp());
    if (!valid) {
      logLoginAttempt(null, ipAddress, userAgent, false, "Invalid or expired OTP");
      throw new AuthException("Invalid or expired OTP");
    }

    User user =
        userRepository
            .findByPhoneAndTenantId(request.phone(), tenant.getId())
            .orElseThrow(() -> new AuthException("No account found with this phone number"));

    if (user.getStatus() != UserStatus.active) {
      throw new AuthException("Account is not active. Contact your administrator.");
    }

    user.setLastLoginAt(Instant.now());
    userRepository.save(user);
    logLoginAttempt(user.getId(), ipAddress, userAgent, true, null);

    String accessToken = jwtService.generateAccessToken(user);
    String refreshToken = jwtService.generateRefreshToken(user);

    return new LoginResponse(
        accessToken,
        refreshToken,
        jwtService.getAccessTokenExpiry(),
        UserResponse.fromEntity(user));
  }

  public LoginResponse refreshToken(RefreshTokenRequest request) {
    Claims claims =
        jwtService
            .validateToken(request.refreshToken())
            .orElseThrow(() -> new AuthException("Invalid or expired refresh token"));

    if (!"refresh".equals(jwtService.extractTokenType(claims))) {
      throw new AuthException("Invalid token type");
    }

    UUID userId = jwtService.extractUserId(claims);
    UUID tenantId = jwtService.extractTenantId(claims);

    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));

    if (user.getStatus() != UserStatus.active) {
      throw new AuthException("Account is not active");
    }

    String accessToken = jwtService.generateAccessToken(user);
    String newRefreshToken = jwtService.generateRefreshToken(user);

    return new LoginResponse(
        accessToken,
        newRefreshToken,
        jwtService.getAccessTokenExpiry(),
        UserResponse.fromEntity(user));
  }

  public void requestPasswordReset(PasswordResetRequest request) {
    Tenant tenant = resolveTenant(request.tenantCode());
    userRepository
        .findByEmailAndTenantId(request.email(), tenant.getId())
        .ifPresent(
            user -> {
              // In production: generate a reset token, store it, send email.
              // For now, log the token (dev only).
              String resetToken = UUID.randomUUID().toString();
              log.info(
                  "Password reset token for {}: {} (dev only — remove in production)",
                  request.email(),
                  resetToken);
            });
    // Always return success to prevent email enumeration
  }

  @Transactional
  public void confirmPasswordReset(PasswordResetConfirmRequest request) {
    // Full implementation requires a password_reset_tokens table or Redis store.
    // For now, validate password rules and throw not-implemented.
    List<String> violations = passwordService.validate(request.newPassword());
    if (!violations.isEmpty()) {
      throw new AuthException(
          "Password does not meet requirements: " + String.join(", ", violations));
    }
    throw new AuthException(
        "Password reset confirmation not yet implemented — requires email integration");
  }

  private Tenant resolveTenant(String tenantCode) {
    return tenantRepository
        .findByCode(tenantCode)
        .orElseThrow(() -> new AuthException("Invalid tenant code"));
  }

  private void logLoginAttempt(
      UUID userId, String ipAddress, String userAgent, boolean success, String failureReason) {
    try {
      LoginHistory history = new LoginHistory();
      history.setUserId(userId);
      history.setIpAddress(ipAddress);
      history.setUserAgent(userAgent);
      history.setSuccess(success);
      history.setFailureReason(failureReason);
      loginHistoryRepository.save(history);
    } catch (Exception e) {
      log.error("Failed to log login attempt", e);
    }
  }
}
