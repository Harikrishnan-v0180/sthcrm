package in.thebotcompany.p2crm.auth.dto;

import in.thebotcompany.p2crm.auth.entity.Gender;
import jakarta.validation.constraints.Email;
import java.time.LocalDate;

public record UpdateProfileRequest(
    String fullName,
    String phone,
    @Email(message = "Invalid email format") String email,
    String address,
    LocalDate dateOfBirth,
    Gender gender) {}
