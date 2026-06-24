package in.thebotcompany.p2crm.cp.dto;

import in.thebotcompany.p2crm.cp.entity.CommissionPayableOn;
import in.thebotcompany.p2crm.cp.entity.CommissionType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record UpdateCommissionStructureRequest(
    UUID projectId,
    CommissionType commissionType,
    BigDecimal commissionValue,
    CommissionPayableOn payableOn,
    LocalDate effectiveFrom,
    LocalDate effectiveTo) {}
