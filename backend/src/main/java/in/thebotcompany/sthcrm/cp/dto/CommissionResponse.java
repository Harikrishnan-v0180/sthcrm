package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.CPCommission;
import in.thebotcompany.sthcrm.cp.entity.CommissionStatus;
import java.time.Instant;
import java.util.UUID;

public record CommissionResponse(
    UUID id,
    UUID channelPartnerId,
    String channelPartnerName,
    UUID leadId,
    String leadDisplayId,
    String leadName,
    UUID bookingId,
    UUID structureId,
    String projectName,
    Long baseAmount,
    Long commissionAmount,
    Long taxAmount,
    Long netAmount,
    CommissionStatus status,
    Instant paidAt,
    String paymentReference,
    Instant createdAt,
    Instant updatedAt) {

  public static CommissionResponse fromEntity(
      CPCommission c,
      String channelPartnerName,
      String leadDisplayId,
      String leadName,
      String projectName) {
    return new CommissionResponse(
        c.getId(),
        c.getChannelPartnerId(),
        channelPartnerName,
        c.getLeadId(),
        leadDisplayId,
        leadName,
        c.getBookingId(),
        c.getStructureId(),
        projectName,
        c.getBaseAmount(),
        c.getCommissionAmount(),
        c.getTaxAmount(),
        c.getNetAmount(),
        c.getStatus(),
        c.getPaidAt(),
        c.getPaymentReference(),
        c.getCreatedAt(),
        c.getUpdatedAt());
  }
}
