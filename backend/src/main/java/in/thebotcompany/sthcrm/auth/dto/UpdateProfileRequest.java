package in.thebotcompany.sthcrm.auth.dto;

import in.thebotcompany.sthcrm.auth.entity.Gender;
import jakarta.validation.constraints.Email;
import java.time.LocalDate;

public record UpdateProfileRequest(
    String fullName,
    String phone,
    @Email(message = "Invalid email format") String email,
    String address,
    LocalDate dateOfBirth,
    Gender gender) {}
