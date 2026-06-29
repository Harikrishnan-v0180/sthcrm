package in.thebotcompany.p2crm.ai.roleplay.builder.dto;

import java.util.List;
import java.util.UUID;

public record BuilderRunResponse(
    UUID builderRunId,
    String status,

    EmployeeSummary employee,
    AnalysisSummary analysis,
    List<WeaknessDto> weaknesses,
    RecommendationDto recommendation,
    List<EvidenceDto> explanation,
    PreviewDto preview) {

  public record EmployeeSummary(UUID id, String name, String role) {}

  public record AnalysisSummary(
      double overallPerformanceScore,
      double confidence,
      int processedSources,
      int availableSources,
      List<SkillScoreDto> skillScores) {}

  public record SkillScoreDto(
      String skillCategory, double score, double confidence, int sourceCount) {}

  public record WeaknessDto(
      String skillCategory,
      String priority,
      double skillScore,
      double businessImpact,
      List<String> evidence,
      int rank) {}

  public record RecommendationDto(
      UUID scenarioId,
      String scenarioName,
      UUID personaId,
      String personaName,
      String difficulty,
      UUID projectId,
      String projectName,
      int targetScore,
      int durationSeconds,
      List<String> focusAreas,
      String languageCode,
      String avatarGender,
      String conversationStartMode) {}

  public record EvidenceDto(String title, String evidenceSummary, String impact) {}

  public record PreviewDto(
      String customerOpening,
      int expectedObjections,
      List<String> keyChallenges,
      List<String> successCriteria) {}
}
