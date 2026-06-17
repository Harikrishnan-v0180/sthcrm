package in.thebotcompany.sthcrm.pipeline.dto;

import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

public record KanbanLeadCard(
    UUID id,
    String displayId,
    String fullName,
    String phone,
    Integer score,
    LeadTemperature temperature,
    long daysInStage,
    Instant nextFollowupAt,
    UUID assignedToUserId) {

  public static KanbanLeadCard fromEntity(Lead l, Instant stageEnteredAt) {
    long days =
        stageEnteredAt != null
            ? ChronoUnit.DAYS.between(stageEnteredAt, Instant.now())
            : ChronoUnit.DAYS.between(l.getCreatedAt(), Instant.now());
    return new KanbanLeadCard(
        l.getId(),
        l.getDisplayId(),
        l.getFullName(),
        l.getPhone(),
        l.getScore(),
        l.getTemperature(),
        days,
        l.getNextFollowupAt(),
        l.getAssignedToUserId());
  }
}
