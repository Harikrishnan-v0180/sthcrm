package in.thebotcompany.sthcrm.cp.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "cp_commissions")
@Getter
@Setter
@NoArgsConstructor
public class CPCommission extends TenantAwareEntity {

  @Column(name = "channel_partner_id", nullable = false)
  private UUID channelPartnerId;

  @Column(name = "lead_id", nullable = false)
  private UUID leadId;

  @Column(name = "booking_id")
  private UUID bookingId;

  @Column(name = "structure_id", nullable = false)
  private UUID structureId;

  @Column(name = "base_amount", nullable = false)
  private Long baseAmount;

  @Column(name = "commission_amount", nullable = false)
  private Long commissionAmount;

  @Column(name = "tax_amount", nullable = false)
  private Long taxAmount = 0L;

  @Column(name = "net_amount", nullable = false)
  private Long netAmount;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CommissionStatus status = CommissionStatus.accrued;

  @Column(name = "paid_at")
  private Instant paidAt;

  @Column(name = "payment_reference")
  private String paymentReference;
}
