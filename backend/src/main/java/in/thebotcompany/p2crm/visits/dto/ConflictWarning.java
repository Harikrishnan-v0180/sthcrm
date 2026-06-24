package in.thebotcompany.p2crm.visits.dto;

import java.time.Instant;
import java.util.UUID;

public record ConflictWarning(UUID conflictingVisitId, Instant conflictingTime, String leadName) {}
