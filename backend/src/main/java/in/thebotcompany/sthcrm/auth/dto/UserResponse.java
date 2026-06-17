package in.thebotcompany.sthcrm.auth.dto;

import in.thebotcompany.sthcrm.auth.entity.Gender;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record UserResponse(
    UUID id,
    String email,
    String phone,
    String fullName,
    UserRole role,
    UUID teamId,
    UUID reportingManagerId,
    UserStatus status,
    String address,
    LocalDate dateOfBirth,
    Gender gender,
    boolean mustChangePassword,
    Instant lastLoginAt,
    Instant createdAt) {

  public static UserResponse fromEntity(User user) {
    return new UserResponse(
        user.getId(),
        user.getEmail(),
        user.getPhone(),
        user.getFullName(),
        user.getRole(),
        user.getTeamId(),
        user.getReportingManagerId(),
        user.getStatus(),
        user.getAddress(),
        user.getDateOfBirth(),
        user.getGender(),
        user.isMustChangePassword(),
        user.getLastLoginAt(),
        user.getCreatedAt());
  }
}
