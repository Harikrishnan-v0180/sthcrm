package in.thebotcompany.sthcrm.leads.dto;

import in.thebotcompany.sthcrm.leads.entity.LeadScore;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import java.time.Instant;
import java.util.UUID;

public record LeadScoreResponse(
    UUID id,
    UUID leadId,
    int score,
    LeadTemperature tier,
    String factorsJson,
    String modelVersion,
    Instant calculatedAt) {

  public static LeadScoreResponse fromEntity(LeadScore ls) {
    return new LeadScoreResponse(
        ls.getId(),
        ls.getLeadId(),
        ls.getScore(),
        ls.getTier(),
        ls.getFactorsJson(),
        ls.getModelVersion(),
        ls.getCalculatedAt());
  }
}
