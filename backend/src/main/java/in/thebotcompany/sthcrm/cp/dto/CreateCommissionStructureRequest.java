package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.CommissionPayableOn;
import in.thebotcompany.sthcrm.cp.entity.CommissionType;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CreateCommissionStructureRequest(
    @NotNull UUID channelPartnerId,
    @NotNull UUID projectId,
    @NotNull CommissionType commissionType,
    @NotNull BigDecimal commissionValue,
    @NotNull CommissionPayableOn payableOn,
    @NotNull LocalDate effectiveFrom,
    LocalDate effectiveTo) {}
