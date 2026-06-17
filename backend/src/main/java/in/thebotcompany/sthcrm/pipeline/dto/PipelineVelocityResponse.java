package in.thebotcompany.sthcrm.pipeline.dto;

import java.math.BigDecimal;
import java.util.List;

public record PipelineVelocityResponse(List<StageVelocity> stages) {

  public record StageVelocity(
      String stage,
      String displayName,
      Long avgTimeSeconds,
      long leadCount,
      BigDecimal conversionToNextPct) {}
}
