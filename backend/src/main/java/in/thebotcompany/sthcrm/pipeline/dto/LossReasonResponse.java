package in.thebotcompany.sthcrm.pipeline.dto;

import in.thebotcompany.sthcrm.pipeline.entity.LossReason;
import java.util.UUID;

public record LossReasonResponse(UUID id, String name, String category, boolean isActive) {

  public static LossReasonResponse fromEntity(LossReason r) {
    return new LossReasonResponse(r.getId(), r.getName(), r.getCategory(), r.isActive());
  }
}
