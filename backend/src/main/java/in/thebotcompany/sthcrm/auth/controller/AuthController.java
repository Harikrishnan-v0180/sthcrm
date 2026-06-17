package in.thebotcompany.sthcrm.auth.controller;

import in.thebotcompany.sthcrm.auth.dto.*;
import in.thebotcompany.sthcrm.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Login, logout, OTP, and password reset")
public class AuthController {

  private final AuthService authService;

  public AuthController(AuthService authService) {
    this.authService = authService;
  }

  @PostMapping("/login")
  @Operation(summary = "Login with email and password")
  public ResponseEntity<LoginResponse> login(
      @Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
    LoginResponse response =
        authService.login(request, getIpAddress(httpRequest), httpRequest.getHeader("User-Agent"));
    return ResponseEntity.ok(response);
  }

  @PostMapping("/login/otp/request")
  @Operation(summary = "Request OTP for mobile login")
  public ResponseEntity<Map<String, String>> requestOtp(@Valid @RequestBody OtpRequestDto request) {
    authService.requestOtp(request);
    return ResponseEntity.ok(Map.of("message", "OTP sent successfully"));
  }

  @PostMapping("/login/otp/verify")
  @Operation(summary = "Verify OTP and login")
  public ResponseEntity<LoginResponse> verifyOtp(
      @Valid @RequestBody OtpVerifyRequest request, HttpServletRequest httpRequest) {
    LoginResponse response =
        authService.verifyOtp(
            request, getIpAddress(httpRequest), httpRequest.getHeader("User-Agent"));
    return ResponseEntity.ok(response);
  }

  @PostMapping("/refresh")
  @Operation(summary = "Refresh access token")
  public ResponseEntity<LoginResponse> refreshToken(
      @Valid @RequestBody RefreshTokenRequest request) {
    LoginResponse response = authService.refreshToken(request);
    return ResponseEntity.ok(response);
  }

  @PostMapping("/logout")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Logout current session")
  public ResponseEntity<Map<String, String>> logout() {
    // Stateless JWT — client discards tokens. Token blacklisting requires Redis (future).
    return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
  }

  @PostMapping("/password/reset/request")
  @Operation(summary = "Request password reset email")
  public ResponseEntity<Map<String, String>> requestPasswordReset(
      @Valid @RequestBody PasswordResetRequest request) {
    authService.requestPasswordReset(request);
    return ResponseEntity.ok(Map.of("message", "If this email exists, a reset link has been sent"));
  }

  @PostMapping("/password/reset/confirm")
  @Operation(summary = "Confirm password reset with token")
  public ResponseEntity<Map<String, String>> confirmPasswordReset(
      @Valid @RequestBody PasswordResetConfirmRequest request) {
    authService.confirmPasswordReset(request);
    return ResponseEntity.ok(Map.of("message", "Password reset successfully"));
  }

  private String getIpAddress(HttpServletRequest request) {
    String xForwardedFor = request.getHeader("X-Forwarded-For");
    if (xForwardedFor != null && !xForwardedFor.isBlank()) {
      return xForwardedFor.split(",")[0].trim();
    }
    return request.getRemoteAddr();
  }
}
