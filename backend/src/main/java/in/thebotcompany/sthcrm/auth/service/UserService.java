package in.thebotcompany.sthcrm.auth.service;

import in.thebotcompany.sthcrm.auth.dto.ChangePasswordRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateTeamRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateUserRequest;
import in.thebotcompany.sthcrm.auth.dto.CreateUserResponse;
import in.thebotcompany.sthcrm.auth.dto.TeamResponse;
import in.thebotcompany.sthcrm.auth.dto.UpdateProfileRequest;
import in.thebotcompany.sthcrm.auth.dto.UpdateTeamRequest;
import in.thebotcompany.sthcrm.auth.dto.UpdateUserRequest;
import in.thebotcompany.sthcrm.auth.dto.UserResponse;
import in.thebotcompany.sthcrm.auth.entity.SpeedAiConsentLog;
import in.thebotcompany.sthcrm.auth.entity.Team;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.SpeedAiConsentLogRepository;
import in.thebotcompany.sthcrm.auth.repo.TeamRepository;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

  private static final char[] PASSWORD_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
  private static final char[] PASSWORD_LOWER = "abcdefghijkmnpqrstuvwxyz".toCharArray();
  private static final char[] PASSWORD_DIGITS = "23456789".toCharArray();
  private static final char[] PASSWORD_SPECIAL = "!@#$%^&*".toCharArray();
  private static final int TEMP_PASSWORD_LENGTH = 10;

  private final UserRepository userRepository;
  private final TeamRepository teamRepository;
  private final PasswordService passwordService;
  private final SpeedAiConsentLogRepository consentLogRepository;
  private final JwtService jwtService;
  private final SecureRandom random = new SecureRandom();

  public UserService(
      UserRepository userRepository,
      TeamRepository teamRepository,
      PasswordService passwordService,
      SpeedAiConsentLogRepository consentLogRepository,
      JwtService jwtService) {
    this.userRepository = userRepository;
    this.teamRepository = teamRepository;
    this.passwordService = passwordService;
    this.consentLogRepository = consentLogRepository;
    this.jwtService = jwtService;
  }

  @Transactional(readOnly = true)
  public Page<UserResponse> listUsers(Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return userRepository.findAllByTenantId(tenantId, pageable).map(UserResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public Page<UserResponse> searchUsers(
      String query, UserRole role, UserStatus status, UUID teamId, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return userRepository
        .searchUsers(tenantId, query != null ? query : "", role, status, teamId, pageable)
        .map(UserResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public UserResponse getUser(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));
    return UserResponse.fromEntity(user);
  }

  @Transactional
  public CreateUserResponse createUser(CreateUserRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    // Phone is the login identifier and must be unique per tenant.
    if (userRepository.findByPhoneAndTenantId(request.phone(), tenantId).isPresent()) {
      throw new AuthException("A user with this phone number already exists");
    }
    if (request.email() != null
        && !request.email().isBlank()
        && userRepository.findByEmailAndTenantId(request.email(), tenantId).isPresent()) {
      throw new AuthException("A user with this email already exists");
    }

    String temporaryPassword = generateTemporaryPassword();

    User user = new User();
    user.setTenantId(tenantId);
    user.setEmail(request.email() != null && !request.email().isBlank() ? request.email() : null);
    user.setPhone(request.phone());
    user.setPasswordHash(passwordService.encode(temporaryPassword));
    user.setFullName(request.fullName());
    user.setRole(request.role());
    user.setTeamId(request.teamId());
    user.setReportingManagerId(request.reportingManagerId());
    user.setMustChangePassword(true);
    user.setTempPasswordIssuedAt(Instant.now());

    user = userRepository.save(user);
    return new CreateUserResponse(UserResponse.fromEntity(user), temporaryPassword);
  }

  @Transactional
  public UserResponse updateUser(UUID userId, UpdateUserRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));

    if (request.email() != null) {
      userRepository
          .findByEmailAndTenantId(request.email(), tenantId)
          .ifPresent(
              existing -> {
                if (!existing.getId().equals(userId)) {
                  throw new AuthException("A user with this email already exists");
                }
              });
      user.setEmail(request.email().isBlank() ? null : request.email());
    }
    if (request.phone() != null) {
      userRepository
          .findByPhoneAndTenantId(request.phone(), tenantId)
          .ifPresent(
              existing -> {
                if (!existing.getId().equals(userId)) {
                  throw new AuthException("A user with this phone number already exists");
                }
              });
      user.setPhone(request.phone());
    }
    if (request.fullName() != null) {
      user.setFullName(request.fullName());
    }
    if (request.role() != null) {
      user.setRole(request.role());
    }
    if (request.teamId() != null) {
      user.setTeamId(request.teamId());
    }
    if (request.reportingManagerId() != null) {
      user.setReportingManagerId(request.reportingManagerId());
    }
    if (request.status() != null) {
      user.setStatus(request.status());
    }
    if (request.address() != null) {
      user.setAddress(request.address().isBlank() ? null : request.address());
    }
    if (request.dateOfBirth() != null) {
      user.setDateOfBirth(request.dateOfBirth());
    }
    if (request.gender() != null) {
      user.setGender(request.gender());
    }

    user = userRepository.save(user);
    return UserResponse.fromEntity(user);
  }

  @Transactional
  public UserResponse updateOwnProfile(UUID userId, UpdateProfileRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));

    if (request.fullName() != null && !request.fullName().isBlank()) {
      user.setFullName(request.fullName());
    }
    if (request.phone() != null && !request.phone().isBlank()) {
      userRepository
          .findByPhoneAndTenantId(request.phone(), tenantId)
          .ifPresent(
              existing -> {
                if (!existing.getId().equals(userId)) {
                  throw new AuthException("A user with this phone number already exists");
                }
              });
      user.setPhone(request.phone());
    }
    if (request.email() != null) {
      if (request.email().isBlank()) {
        user.setEmail(null);
      } else {
        userRepository
            .findByEmailAndTenantId(request.email(), tenantId)
            .ifPresent(
                existing -> {
                  if (!existing.getId().equals(userId)) {
                    throw new AuthException("A user with this email already exists");
                  }
                });
        user.setEmail(request.email());
      }
    }
    if (request.address() != null) {
      user.setAddress(request.address().isBlank() ? null : request.address());
    }
    if (request.dateOfBirth() != null) {
      user.setDateOfBirth(request.dateOfBirth());
    }
    if (request.gender() != null) {
      user.setGender(request.gender());
    }

    user = userRepository.save(user);
    return UserResponse.fromEntity(user);
  }

  @Transactional
  public UserResponse changePassword(UUID userId, ChangePasswordRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));

    if (!passwordService.matches(request.currentPassword(), user.getPasswordHash())) {
      throw new AuthException("Current password is incorrect");
    }

    List<String> violations = passwordService.validate(request.newPassword());
    if (!violations.isEmpty()) {
      throw new AuthException(
          "Password does not meet requirements: " + String.join(", ", violations));
    }

    if (passwordService.matches(request.newPassword(), user.getPasswordHash())) {
      throw new AuthException("New password must be different from the current password");
    }

    user.setPasswordHash(passwordService.encode(request.newPassword()));
    user.setMustChangePassword(false);
    user.setTempPasswordIssuedAt(null);
    user = userRepository.save(user);
    return UserResponse.fromEntity(user);
  }

  @Transactional(readOnly = true)
  public List<TeamResponse> listTeams() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return teamRepository.findAllByTenantId(tenantId).stream()
        .map(TeamResponse::fromEntity)
        .toList();
  }

  @Transactional
  public TeamResponse createTeam(CreateTeamRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    if (request.managerUserId() != null) {
      userRepository
          .findByIdAndTenantId(request.managerUserId(), tenantId)
          .orElseThrow(
              () -> new AuthException("Manager user not found in tenant"));
    }

    Team team = new Team();
    team.setTenantId(tenantId);
    team.setName(request.name().trim());
    team.setManagerUserId(request.managerUserId());

    team = teamRepository.save(team);
    return TeamResponse.fromEntity(team);
  }

  @Transactional
  public TeamResponse updateTeam(UUID teamId, UpdateTeamRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Team team =
        teamRepository
            .findByIdAndTenantId(teamId, tenantId)
            .orElseThrow(() -> new AuthException("Team not found"));

    if (request.name() != null && !request.name().isBlank()) {
      team.setName(request.name().trim());
    }
    if (request.managerUserId() != null) {
      userRepository
          .findByIdAndTenantId(request.managerUserId(), tenantId)
          .orElseThrow(
              () -> new AuthException("Manager user not found in tenant"));
      team.setManagerUserId(request.managerUserId());
    }

    team = teamRepository.save(team);
    return TeamResponse.fromEntity(team);
  }

  @Transactional
  public void deleteTeam(UUID teamId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Team team =
        teamRepository
            .findByIdAndTenantId(teamId, tenantId)
            .orElseThrow(() -> new AuthException("Team not found"));

    // Soft delete — TenantAwareEntity carries deletedAt and all queries
    // already filter on `deletedAt IS NULL`. Existing users that reference
    // this team_id stay intact; the team is just hidden from new assignments.
    team.setDeletedAt(java.time.Instant.now());
    teamRepository.save(team);
  }

  /**
   * Records that the current user accepted the Speed AI data-processing
   * disclosure notice (DPDPA 2023 §6). Fire-and-forget from the frontend;
   * each acceptance creates one immutable row.
   */
  @Transactional
  public void recordSpeedAiConsent(UUID userId, String ipAddress, String userAgent) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));

    SpeedAiConsentLog log = new SpeedAiConsentLog();
    log.setTenantId(tenantId);
    log.setUserId(user.getId());
    log.setIpAddress(ipAddress);
    log.setUserAgent(userAgent);
    consentLogRepository.save(log);
  }

  /**
   * Generates a 365-day service JWT for the given PORTAL_SERVICE user.
   * Only SUPER_ADMIN can call this. Put the returned token in
   * CRM_SERVICE_TOKEN env var of the Next.js portal proxy.
   */
  @Transactional(readOnly = true)
  public String generatePortalServiceToken(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    User user =
        userRepository
            .findByIdAndTenantId(userId, tenantId)
            .orElseThrow(() -> new AuthException("User not found"));
    if (user.getRole() != UserRole.PORTAL_SERVICE) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "User must have role PORTAL_SERVICE");
    }
    return jwtService.generatePortalServiceToken(user);
  }

  private String generateTemporaryPassword() {
    StringBuilder sb = new StringBuilder(TEMP_PASSWORD_LENGTH);
    sb.append(PASSWORD_UPPER[random.nextInt(PASSWORD_UPPER.length)]);
    sb.append(PASSWORD_LOWER[random.nextInt(PASSWORD_LOWER.length)]);
    sb.append(PASSWORD_DIGITS[random.nextInt(PASSWORD_DIGITS.length)]);
    sb.append(PASSWORD_SPECIAL[random.nextInt(PASSWORD_SPECIAL.length)]);
    char[] pool =
        ("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*").toCharArray();
    while (sb.length() < TEMP_PASSWORD_LENGTH) {
      sb.append(pool[random.nextInt(pool.length)]);
    }
    // Shuffle the result so the guaranteed-class characters aren't always in positions 0–3.
    char[] chars = sb.toString().toCharArray();
    for (int i = chars.length - 1; i > 0; i--) {
      int j = random.nextInt(i + 1);
      char tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return new String(chars);
  }
}
