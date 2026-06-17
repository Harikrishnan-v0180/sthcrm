package in.thebotcompany.sthcrm.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record OtpVerifyRequest(
    @NotBlank(message = "Phone is required")
        @Pattern(regexp = "^\\+91\\d{10}$", message = "Phone must be E.164 format (+91XXXXXXXXXX)")
        String phone,
    @NotBlank(message = "OTP is required")
        @Pattern(regexp = "^\\d{6}$", message = "OTP must be 6 digits")
        String otp,
    @NotBlank(message = "Tenant code is required") String tenantCode) {}
