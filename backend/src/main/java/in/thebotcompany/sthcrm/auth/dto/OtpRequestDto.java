package in.thebotcompany.sthcrm.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record OtpRequestDto(
    @NotBlank(message = "Phone is required")
        @Pattern(regexp = "^\\+91\\d{10}$", message = "Phone must be E.164 format (+91XXXXXXXXXX)")
        String phone,
    @NotBlank(message = "Tenant code is required") String tenantCode) {}
