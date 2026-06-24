package in.thebotcompany.p2crm.visits.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record RescheduleSiteVisitRequest(@NotNull Instant newScheduledAt, String reason) {}
