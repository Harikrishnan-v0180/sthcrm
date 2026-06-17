package in.thebotcompany.sthcrm.visits.dto;

import java.time.Instant;
import java.util.UUID;

public record ConflictWarning(UUID conflictingVisitId, Instant conflictingTime, String leadName) {}
