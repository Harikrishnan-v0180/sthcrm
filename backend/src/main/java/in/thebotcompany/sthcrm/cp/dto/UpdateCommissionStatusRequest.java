package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.CommissionStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateCommissionStatusRequest(
    @NotNull CommissionStatus status, String paymentReference) {}
