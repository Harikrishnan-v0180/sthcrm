package in.thebotcompany.sthcrm.cp.dto;

import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record CreateChannelPartnerRequest(
    @NotBlank String name,
    String companyName,
    String contactPerson,
    @NotBlank String phone,
    String email,
    String pan,
    String gstNumber,
    String reraRegistration,
    String bankAccountJson,
    LocalDate agreementStartDate,
    LocalDate agreementEndDate,
    String agreementDocUrl,
    String address,
    String city,
    String state,
    String notes) {}
