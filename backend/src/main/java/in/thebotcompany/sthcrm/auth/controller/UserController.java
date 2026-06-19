package in.thebotcompany.sthcrm.auth.controller;

import in.thebotcompany.sthcrm.auth.dto.ChangePasswordRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateTeamRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateUserRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateUserResponse;
import in.thebotcompany.sthcrm.auth.dto.TeamResponse;
import in.thebotcompany.sthcrm.auth.dto.UpdateProfileRequest;
import in.thebotcompany.sthcrm.auth.dto.UpdateTeamRequest;
import in.thebotcompany.sthcrm.auth.dto.UpdateUserRequest;
import in.thebotcompany.sthcrm.auth.dto.UserResponse;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users", description = "User management and profiles")
public class UserController {

  private final UserService userService;

  public UserController(UserService userService) {
    this.userService = userService;
  }

  @GetMapping
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "List users with filters")
  public ResponseEntity<Page<UserResponse>> listUsers(
      @RequestParam(required = false) String query,
      @RequestParam(required = false) UserRole role,
      @RequestParam(required = false) UserStatus status,
      @RequestParam(required = false) UUID teamId,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(userService.searchUsers(query, role, status, teamId, pageable));
  }

  @PostMapping
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(
      summary = "Create a new user",
      description =
          "Creates a user with a system-generated temporary password. The plaintext"
              + " password is returned ONCE in the response so the admin can share it"
              + " with the user. The user must change it on first login.")
  public ResponseEntity<CreateUserResponse> createUser(
      @Valid @RequestBody CreateUserRequest request) {
    CreateUserResponse response = userService.createUser(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @PatchMapping("/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "Update a user")
  public ResponseEntity<UserResponse> updateUser(
      @PathVariable UUID id, @Valid @RequestBody UpdateUserRequest request) {
    return ResponseEntity.ok(userService.updateUser(id, request));
  }

  @GetMapping("/me")
  @Operation(summary = "Get current authenticated user profile")
  public ResponseEntity<UserResponse> getCurrentUser(@AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(userService.getUser(currentUserId));
  }

  @PatchMapping("/me")
  @Operation(summary = "Update current user's profile")
  public ResponseEntity<UserResponse> updateOwnProfile(
      @AuthenticationPrincipal UUID currentUserId,
      @Valid @RequestBody UpdateProfileRequest request) {
    return ResponseEntity.ok(userService.updateOwnProfile(currentUserId, request));
  }

  @PostMapping("/me/password")
  @Operation(
      summary = "Change current user's password",
      description =
          "Used both for the forced first-login change (where currentPassword is the"
              + " admin-issued temporary password) and for regular password updates.")
  public ResponseEntity<UserResponse> changePassword(
      @AuthenticationPrincipal UUID currentUserId,
      @Valid @RequestBody ChangePasswordRequest request) {
    return ResponseEntity.ok(userService.changePassword(currentUserId, request));
  }

  @GetMapping("/teams")
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "List all teams")
  public ResponseEntity<List<TeamResponse>> listTeams() {
    return ResponseEntity.ok(userService.listTeams());
  }

  @PostMapping("/teams")
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "Create a team")
  public ResponseEntity<TeamResponse> createTeam(@Valid @RequestBody CreateTeamRequest request) {
    TeamResponse response = userService.createTeam(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @PatchMapping("/teams/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "Update a team")
  public ResponseEntity<TeamResponse> updateTeam(
      @PathVariable UUID id, @RequestBody UpdateTeamRequest request) {
    return ResponseEntity.ok(userService.updateTeam(id, request));
  }

  @DeleteMapping("/teams/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN') or hasRole('SALES_HEAD')")
  @Operation(summary = "Soft-delete a team (existing user-team links stay intact)")
  public ResponseEntity<Void> deleteTeam(@PathVariable UUID id) {
    userService.deleteTeam(id);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/me/speed-ai-consent")
  @Operation(
      summary = "Record Speed AI data-processing consent (DPDPA 2023)",
      description =
          "Fired once when the user clicks 'Got it, continue' on the Speed AI disclosure"
              + " modal. Creates an immutable audit record. Idempotent — multiple calls"
              + " create multiple rows (one per session is fine).")
  public ResponseEntity<Void> recordSpeedAiConsent(
      @AuthenticationPrincipal UUID currentUserId, HttpServletRequest request) {
    userService.recordSpeedAiConsent(
        currentUserId,
        request.getRemoteAddr(),
        request.getHeader("User-Agent"));
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/service-token")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Operation(
      summary = "Generate a 365-day service JWT for a PORTAL_SERVICE user",
      description =
          "Use this token as CRM_SERVICE_TOKEN in the Next.js portal proxy .env.local."
              + " The user must have role=PORTAL_SERVICE. Only SUPER_ADMIN can call this.")
  public ResponseEntity<Map<String, String>> generateServiceToken(@PathVariable UUID id) {
    String token = userService.generatePortalServiceToken(id);
    return ResponseEntity.ok(Map.of("token", token));
  }
}
