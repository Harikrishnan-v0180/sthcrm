package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.CPStatus;
import in.thebotcompany.sthcrm.cp.entity.ChannelPartner;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ChannelPartnerResponse(
    UUID id,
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
    String notes,
    Instant archivedAt,
    Instant createdAt,
    Instant updatedAt) {

  public static ChannelPartnerResponse fromEntity(ChannelPartner cp) {
    return new ChannelPartnerResponse(
        cp.getId(),
        cp.getName(),
        cp.getCompanyName(),
        cp.getContactPerson(),
        cp.getPhone(),
        cp.getEmail(),
        cp.getPan(),
        cp.getGstNumber(),
        cp.getReraRegistration(),
        cp.getBankAccountJson(),
        cp.getAgreementStartDate(),
        cp.getAgreementEndDate(),
        cp.getAgreementDocUrl(),
        cp.getStatus(),
        cp.getAddress(),
        cp.getCity(),
        cp.getState(),
        cp.getNotes(),
        cp.getArchivedAt(),
        cp.getCreatedAt(),
        cp.getUpdatedAt());
  }
}
