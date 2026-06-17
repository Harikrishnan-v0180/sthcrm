package in.thebotcompany.sthcrm.cp.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateCommissionRequest(
    @NotNull UUID channelPartnerId,
    @NotNull UUID leadId,
    @NotNull UUID structureId,
    @NotNull Long baseAmount,
    @NotNull Long commissionAmount,
    Long taxAmount,
    @NotNull Long netAmount) {}
