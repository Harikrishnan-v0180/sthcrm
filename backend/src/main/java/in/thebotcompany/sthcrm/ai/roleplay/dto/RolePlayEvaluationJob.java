package in.thebotcompany.sthcrm.ai.roleplay.dto;

import java.time.Instant;
import java.util.UUID;

public record RolePlayEvaluationJob(
    UUID eventId,
    UUID sessionId,
    UUID tenantId,
    UUID employeeId,
    String promptVersion,
    Instant requestedAt) {}
