package in.thebotcompany.p2crm.cp.dto;

import in.thebotcompany.p2crm.cp.entity.CommissionStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateCommissionStatusRequest(
    @NotNull CommissionStatus status, String paymentReference) {}
