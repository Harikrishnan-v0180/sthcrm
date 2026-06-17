package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.CPCommissionStructure;
import in.thebotcompany.sthcrm.cp.entity.CommissionPayableOn;
import in.thebotcompany.sthcrm.cp.entity.CommissionType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record CommissionStructureResponse(
    UUID id,
    UUID channelPartnerId,
    String channelPartnerName,
    UUID projectId,
    String projectName,
    CommissionType commissionType,
    BigDecimal commissionValue,
    CommissionPayableOn payableOn,
    LocalDate effectiveFrom,
    LocalDate effectiveTo,
    Instant createdAt,
    Instant updatedAt) {

  public static CommissionStructureResponse fromEntity(
      CPCommissionStructure s, String channelPartnerName, String projectName) {
    return new CommissionStructureResponse(
        s.getId(),
        s.getChannelPartnerId(),
        channelPartnerName,
        s.getProjectId(),
        projectName,
        s.getCommissionType(),
        s.getCommissionValue(),
        s.getPayableOn(),
        s.getEffectiveFrom(),
        s.getEffectiveTo(),
        s.getCreatedAt(),
        s.getUpdatedAt());
  }
}
