package in.thebotcompany.p2crm.auth.dto;

import in.thebotcompany.p2crm.auth.entity.Gender;
import in.thebotcompany.p2crm.auth.entity.UserRole;
import in.thebotcompany.p2crm.auth.entity.UserStatus;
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
