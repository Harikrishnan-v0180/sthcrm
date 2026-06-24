package in.thebotcompany.p2crm.leads.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record AssignLeadRequest(@NotNull UUID assignToUserId, String reason) {}
