package in.thebotcompany.sthcrm.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record LoginRequest(
    @NotBlank(message = "Phone number is required")
        @Pattern(
            regexp = "^\\+?\\d{10,15}$",
            message = "Phone must be 10–15 digits, optionally prefixed with +")
        String phone,
    @NotBlank(message = "Password is required") String password,
    @NotBlank(message = "Tenant code is required") String tenantCode) {}
