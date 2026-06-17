package in.thebotcompany.sthcrm.auth.dto;

import in.thebotcompany.sthcrm.auth.entity.Gender;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import java.time.LocalDate;
import java.util.UUID;

public record UpdateUserRequest(
    String email,
    String phone,
    String fullName,
    UserRole role,
    UUID teamId,
    UUID reportingManagerId,
    UserStatus status,
    String address,
    LocalDate dateOfBirth,
    Gender gender) {}
