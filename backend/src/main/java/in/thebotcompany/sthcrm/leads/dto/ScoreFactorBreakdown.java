package in.thebotcompany.sthcrm.leads.dto;

public record ScoreFactorBreakdown(
    FactorDetail sourceQuality,
    FactorDetail engagement,
    FactorDetail recency,
    FactorDetail pipelineStage,
    FactorDetail budgetMatch) {

  public record FactorDetail(
      String name, int rawScore, double weight, int weightedScore, String reason) {}
}
