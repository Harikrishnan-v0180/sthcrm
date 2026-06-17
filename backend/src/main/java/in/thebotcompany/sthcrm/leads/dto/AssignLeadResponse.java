package in.thebotcompany.sthcrm.leads.dto;

import java.time.Instant;
import java.util.UUID;

public record AssignLeadResponse(
    UUID leadId, String displayId, UUID previousAssignee, UUID newAssignee, Instant assignedAt) {}
