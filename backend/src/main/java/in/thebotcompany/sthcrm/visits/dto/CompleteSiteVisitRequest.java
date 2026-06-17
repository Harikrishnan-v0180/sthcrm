package in.thebotcompany.sthcrm.visits.dto;

import in.thebotcompany.sthcrm.visits.entity.VisitOutcome;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CompleteSiteVisitRequest(
    Integer attendeesActual,
    List<UUID> unitsShown,
    String customerFeedbackText,
    @Min(1) @Max(5) Integer customerRating,
    @NotNull VisitOutcome outcome,
    String nextAction,
    LocalDate nextActionDate,
    String internalNotes) {}
