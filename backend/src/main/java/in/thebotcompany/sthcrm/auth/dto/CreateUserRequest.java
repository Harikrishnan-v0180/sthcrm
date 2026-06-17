package in.thebotcompany.sthcrm.auth.dto;

import in.thebotcompany.sthcrm.auth.entity.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;

public record CreateUserRequest(
    @NotBlank(message = "Full name is required") String fullName,
    @NotBlank(message = "Phone number is required")
        @Pattern(
            regexp = "^\\+?\\d{10,15}$",
            message = "Phone must be 10–15 digits, optionally prefixed with +")
        String phone,
    @NotNull(message = "Role is required") UserRole role,
    @Email(message = "Invalid email format") String email,
    UUID teamId,
    UUID reportingManagerId) {}
