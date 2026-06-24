package in.thebotcompany.p2crm.cp.dto;

import in.thebotcompany.p2crm.cp.entity.CPStatus;
import java.time.LocalDate;

public record UpdateChannelPartnerRequest(
    String name,
    String companyName,
    String contactPerson,
    String phone,
    String email,
    String pan,
    String gstNumber,
    String reraRegistration,
    String bankAccountJson,
    LocalDate agreementStartDate,
    LocalDate agreementEndDate,
    String agreementDocUrl,
    CPStatus status,
    String address,
    String city,
    String state,
    String notes) {}
