package in.thebotcompany.p2crm.ai.roleplay.builder.service;

import in.thebotcompany.p2crm.ai.roleplay.builder.entity.SkillCategory;
import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayCategoryScore;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

@Service
public class EmployeeSkillAnalysisService {

  private static final int DEFAULT_SESSION_WINDOW = 5;

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayEvaluationRepository evaluationRepository;
  private final RolePlayCategoryScoreRepository categoryScoreRepository;

  public EmployeeSkillAnalysisService(
      RolePlaySessionRepository sessionRepository,
      RolePlayEvaluationRepository evaluationRepository,
      RolePlayCategoryScoreRepository categoryScoreRepository) {
    this.sessionRepository = sessionRepository;
    this.evaluationRepository = evaluationRepository;
    this.categoryScoreRepository = categoryScoreRepository;
  }

  public record SkillScoreResult(
      SkillCategory skillCategory,
      BigDecimal score,
      BigDecimal confidence,
      int sourceCount,
      String evidenceSummary) {}

  public record AnalysisResult(
      List<SkillScoreResult> skillScores,
      BigDecimal overallScore,
      BigDecimal confidence,
      int processedSessions) {}

  /** Analyse an employee's recent role-play sessions and return per-skill scores. */
  public AnalysisResult analyse(UUID tenantId, UUID employeeId) {
    // Find last N completed sessions
    var sessionPage = sessionRepository
        .findByEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(
            employeeId, PageRequest.of(0, DEFAULT_SESSION_WINDOW));
    List<RolePlaySession> sessions = sessionPage.getContent().stream()
        .filter(s -> s.getStatus() == RolePlayStatus.COMPLETED)
        .toList();

    if (sessions.isEmpty()) {
      return new AnalysisResult(List.of(), BigDecimal.ZERO, BigDecimal.ZERO, 0);
    }

    List<UUID> sessionIds = sessions.stream().map(RolePlaySession::getId).toList();

    // Load evaluations that didn't fail (failureCode is null = completed successfully)
    List<RolePlayEvaluation> evals = evaluationRepository.findBySessionIdIn(sessionIds).stream()
        .filter(e -> e.getFailureCode() == null)
        .toList();

    if (evals.isEmpty()) {
      return new AnalysisResult(List.of(), BigDecimal.ZERO, BigDecimal.ZERO, sessions.size());
    }

    // Accumulate scores per EvaluationCategory
    Map<EvaluationCategory, List<Double>> catAccum = new EnumMap<>(EvaluationCategory.class);
    int totalScore = 0;
    int scoreCount = 0;

    for (RolePlayEvaluation eval : evals) {
      List<RolePlayCategoryScore> catScores =
          categoryScoreRepository.findByEvaluationIdOrderByCategory(eval.getId());
      for (RolePlayCategoryScore cs : catScores) {
        if (cs.getMaximumScore() != null && cs.getMaximumScore() > 0) {
          double pct = (double) cs.getScore() / cs.getMaximumScore() * 100.0;
          catAccum.computeIfAbsent(cs.getCategory(), k -> new ArrayList<>()).add(pct);
        }
      }
      if (eval.getOverallScore() != null) {
        totalScore += eval.getOverallScore();
        scoreCount++;
      }
    }

    // Build skill score results
    List<SkillScoreResult> results = new ArrayList<>();
    for (Map.Entry<EvaluationCategory, List<Double>> entry : catAccum.entrySet()) {
      SkillCategory skill = mapCategory(entry.getKey());
      if (skill == null) continue;
      List<Double> scores = entry.getValue();
      double avg = scores.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
      double confidence = Math.min(1.0, (double) scores.size() / DEFAULT_SESSION_WINDOW);
      results.add(new SkillScoreResult(
          skill,
          BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP),
          BigDecimal.valueOf(confidence).setScale(3, RoundingMode.HALF_UP),
          scores.size(),
          buildEvidenceSummary(entry.getKey(), scores.size(), avg)));
    }

    BigDecimal overallScore = scoreCount > 0
        ? BigDecimal.valueOf((double) totalScore / scoreCount).setScale(2, RoundingMode.HALF_UP)
        : BigDecimal.ZERO;
    BigDecimal confidence = BigDecimal.valueOf(
        Math.min(1.0, (double) evals.size() / DEFAULT_SESSION_WINDOW)).setScale(3, RoundingMode.HALF_UP);

    return new AnalysisResult(results, overallScore, confidence, evals.size());
  }

  private static SkillCategory mapCategory(EvaluationCategory cat) {
    return switch (cat) {
      case OPENING_AND_PROFESSIONALISM -> SkillCategory.OPENING;
      case LEAD_QUALIFICATION         -> SkillCategory.QUALIFICATION;
      case ACTIVE_LISTENING           -> SkillCategory.LISTENING;
      case PROJECT_KNOWLEDGE          -> SkillCategory.PROJECT_KNOWLEDGE;
      case OBJECTION_HANDLING         -> SkillCategory.OBJECTION_HANDLING;
      case COMMUNICATION_CLARITY      -> SkillCategory.COMMUNICATION;
      case COMPLIANCE_AND_ACCURACY    -> SkillCategory.COMPLIANCE;
      case CLOSING_AND_NEXT_ACTION    -> SkillCategory.FOLLOW_UP;
    };
  }

  private static String buildEvidenceSummary(EvaluationCategory cat, int count, double avg) {
    String label = cat.name().toLowerCase().replace('_', ' ');
    return String.format("%.0f%% average across %d recent session%s in %s",
        avg, count, count == 1 ? "" : "s", label);
  }
}
