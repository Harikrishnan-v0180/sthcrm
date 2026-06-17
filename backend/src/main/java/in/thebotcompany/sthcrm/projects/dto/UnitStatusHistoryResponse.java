package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.UnitStatusHistory;
import java.time.Instant;
import java.util.UUID;

/**
 * Audit-trail row for the unit detail drawer's timeline. Ordered newest-first
 * at query time so the UI can render top-down without re-sorting.
 */
public record UnitStatusHistoryResponse(
    UUID id,
    UUID unitId,
    String fromStatus,
    String toStatus,
    UUID changedBy,
    Instant changedAt,
    String reason) {

  public static UnitStatusHistoryResponse fromEntity(UnitStatusHistory h) {
    return new UnitStatusHistoryResponse(
        h.getId(),
        h.getUnitId(),
        h.getFromStatus(),
        h.getToStatus(),
        h.getChangedBy(),
        h.getChangedAt(),
        h.getReason());
  }
}
