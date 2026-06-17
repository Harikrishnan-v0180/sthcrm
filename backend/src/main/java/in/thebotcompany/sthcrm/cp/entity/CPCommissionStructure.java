package in.thebotcompany.sthcrm.cp.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "cp_commission_structures")
@Getter
@Setter
@NoArgsConstructor
public class CPCommissionStructure extends TenantAwareEntity {

  @Column(name = "channel_partner_id", nullable = false)
  private UUID channelPartnerId;

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Enumerated(EnumType.STRING)
  @Column(name = "commission_type", nullable = false, length = 20)
  private CommissionType commissionType;

  @Column(name = "commission_value", nullable = false, precision = 12, scale = 2)
  private BigDecimal commissionValue;

  @Enumerated(EnumType.STRING)
  @Column(name = "payable_on", nullable = false, length = 20)
  private CommissionPayableOn payableOn;

  @Column(name = "effective_from", nullable = false)
  private LocalDate effectiveFrom;

  @Column(name = "effective_to")
  private LocalDate effectiveTo;
}
