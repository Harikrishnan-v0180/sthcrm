package in.thebotcompany.sthcrm.visits.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record RescheduleSiteVisitRequest(@NotNull Instant newScheduledAt, String reason) {}
