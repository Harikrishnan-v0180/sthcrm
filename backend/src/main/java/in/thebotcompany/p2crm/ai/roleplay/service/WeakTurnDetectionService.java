package in.thebotcompany.p2crm.ai.roleplay.service;

import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayCategoryScore;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayComplianceWarning;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvaluation;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayEvidence;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayRecommendedResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.p2crm.ai.roleplay.entity.Speaker;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayComplianceWarningRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvidenceRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayRecommendedResponseRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WeakTurnDetectionService {

  static final Map<EvaluationCategory, Integer> RUBRIC_MAX = new LinkedHashMap<>();
  static {
    RUBRIC_MAX.put(EvaluationCategory.OPENING_AND_PROFESSIONALISM, 10);
    RUBRIC_MAX.put(EvaluationCategory.LEAD_QUALIFICATION, 15);
    RUBRIC_MAX.put(EvaluationCategory.ACTIVE_LISTENING, 10);
    RUBRIC_MAX.put(EvaluationCategory.PROJECT_KNOWLEDGE, 15);
    RUBRIC_MAX.put(EvaluationCategory.OBJECTION_HANDLING, 20);
    RUBRIC_MAX.put(EvaluationCategory.COMMUNICATION_CLARITY, 10);
    RUBRIC_MAX.put(EvaluationCategory.COMPLIANCE_AND_ACCURACY, 10);
    RUBRIC_MAX.put(EvaluationCategory.CLOSING_AND_NEXT_ACTION, 10);
  }

  private final RolePlayCategoryScoreRepository categoryScoreRepository;
  private final RolePlayEvidenceRepository evidenceRepository;
  private final RolePlayComplianceWarningRepository complianceWarningRepository;
  private final RolePlayRecommendedResponseRepository recommendedResponseRepository;

  public WeakTurnDetectionService(
      RolePlayCategoryScoreRepository categoryScoreRepository,
      RolePlayEvidenceRepository evidenceRepository,
      RolePlayComplianceWarningRepository complianceWarningRepository,
      RolePlayRecommendedResponseRepository recommendedResponseRepository) {
    this.categoryScoreRepository = categoryScoreRepository;
    this.evidenceRepository = evidenceRepository;
    this.complianceWarningRepository = complianceWarningRepository;
    this.recommendedResponseRepository = recommendedResponseRepository;
  }

  public record WeakTurn(
      UUID turnId,
      int turnSequence,
      String customerQuestion,
      String employeeResponse,
      EvaluationCategory category,
      int originalScore,
      int maximumScore,
      int scorePercent,
      List<String> issues,
      String coachingRecommendation,
      int priority   // lower = more critical
  ) {}

  @Transactional(readOnly = true)
  public List<WeakTurn> detectWeakTurns(
      RolePlayEvaluation evaluation,
      List<RolePlayTurn> allTurns) {

    UUID evalId = evaluation.getId();

    List<RolePlayCategoryScore> catScores = categoryScoreRepository
        .findByEvaluationIdOrderByCategory(evalId);

    List<RolePlayEvidence> allEvidence = new ArrayList<>();
    Map<UUID, List<RolePlayEvidence>> evidenceByCatScore = new HashMap<>();
    for (RolePlayCategoryScore cs : catScores) {
      List<RolePlayEvidence> ev = evidenceRepository
          .findByCategoryScoreIdOrderBySequenceNumber(cs.getId());
      allEvidence.addAll(ev);
      evidenceByCatScore.put(cs.getId(), ev);
    }

    List<RolePlayComplianceWarning> warnings = complianceWarningRepository
        .findByEvaluationIdOrderByCreatedAt(evalId);

    List<RolePlayRecommendedResponse> recommendations = recommendedResponseRepository
        .findByEvaluationIdOrderByTurnSequence(evalId);

    Map<Integer, RolePlayTurn> turnBySeq = new HashMap<>();
    Map<UUID, RolePlayTurn> turnById = new HashMap<>();
    for (RolePlayTurn t : allTurns) {
      turnBySeq.put(t.getSequenceNumber(), t);
      turnById.put(t.getId(), t);
    }

    // Group data by employee turn
    Map<UUID, TurnCandidate> candidatesByTurnId = new LinkedHashMap<>();

    // From evidence in low-scoring categories
    for (RolePlayCategoryScore cs : catScores) {
      int max = RUBRIC_MAX.getOrDefault(cs.getCategory(), 0);
      if (max == 0) continue;
      double pct = (double) cs.getScore() / max * 100;
      if (pct >= 70) continue; // Only care about weak categories

      List<RolePlayEvidence> ev = evidenceByCatScore.getOrDefault(cs.getId(), List.of());
      for (RolePlayEvidence e : ev) {
        RolePlayTurn turn = e.getTurnId() != null ? turnById.get(e.getTurnId()) : null;
        if (turn == null || turn.getSpeaker() != Speaker.EMPLOYEE) continue;

        TurnCandidate c = candidatesByTurnId.computeIfAbsent(turn.getId(),
            id -> new TurnCandidate(turn));
        c.addCategory(cs.getCategory(), cs.getScore(), max);
        if (e.getObservation() != null && !e.getObservation().isBlank()) {
          c.addIssue(e.getObservation());
        }
      }
    }

    // From compliance warnings (highest priority)
    for (RolePlayComplianceWarning w : warnings) {
      if (w.getTurnId() == null) continue;
      RolePlayTurn turn = turnById.get(w.getTurnId());
      if (turn == null || turn.getSpeaker() != Speaker.EMPLOYEE) continue;

      TurnCandidate c = candidatesByTurnId.computeIfAbsent(turn.getId(),
          id -> new TurnCandidate(turn));
      c.addIssue("[Compliance] " + w.getDescription());
      if ("CRITICAL".equalsIgnoreCase(w.getSeverity())) {
        c.addPriorityBoost(-100);
      } else {
        c.addPriorityBoost(-30);
      }
    }

    // From recommended responses — attach coaching recommendation
    Map<Integer, String> recBySeq = new HashMap<>();
    for (RolePlayRecommendedResponse r : recommendations) {
      if (r.getRecommendedResponse() != null && !r.getRecommendedResponse().isBlank()) {
        recBySeq.put(r.getTurnSequence(), r.getRecommendedResponse());
      }
    }

    List<WeakTurn> result = new ArrayList<>();
    for (TurnCandidate c : candidatesByTurnId.values()) {
      RolePlayTurn empTurn = c.turn;
      RolePlayTurn precedingCustomerTurn = findPrecedingCustomerTurn(empTurn, turnBySeq);
      String customerQuestion = precedingCustomerTurn != null
          ? precedingCustomerTurn.getText() : "(session opening)";

      String recommendation = recBySeq.get(empTurn.getSequenceNumber());
      if (recommendation == null) recommendation = buildDefaultRecommendation(c);

      int scorePercent = c.maxScore > 0 ? (c.score * 100 / c.maxScore) : 0;

      result.add(new WeakTurn(
          empTurn.getId(),
          empTurn.getSequenceNumber(),
          customerQuestion,
          empTurn.getText(),
          c.primaryCategory,
          c.score,
          c.maxScore,
          scorePercent,
          c.issues,
          recommendation,
          c.priority
      ));
    }

    result.sort(Comparator.comparingInt(WeakTurn::priority));
    return result;
  }

  private RolePlayTurn findPrecedingCustomerTurn(
      RolePlayTurn empTurn, Map<Integer, RolePlayTurn> turnBySeq) {
    for (int seq = empTurn.getSequenceNumber() - 1; seq >= 1; seq--) {
      RolePlayTurn t = turnBySeq.get(seq);
      if (t != null && t.getSpeaker() == Speaker.CUSTOMER) return t;
    }
    return null;
  }

  private String buildDefaultRecommendation(TurnCandidate c) {
    if (c.primaryCategory == null) return "Review this response and consider how to improve it.";
    return switch (c.primaryCategory) {
      case LEAD_QUALIFICATION ->
          "Ask about budget range, timeline, and decision-maker before recommending a unit.";
      case OBJECTION_HANDLING ->
          "Acknowledge the concern first, then use approved project facts to address it.";
      case PROJECT_KNOWLEDGE ->
          "Use only approved project information. Avoid making claims you cannot verify.";
      case COMPLIANCE_AND_ACCURACY ->
          "Do not make promises about returns or guaranteed appreciation. Stick to approved statements.";
      case CLOSING_AND_NEXT_ACTION ->
          "Propose a clear next step: site visit, cost sheet, or follow-up call.";
      case ACTIVE_LISTENING ->
          "Reflect back the customer's concern before providing your answer.";
      case COMMUNICATION_CLARITY ->
          "Keep your response focused and concise. Avoid filler phrases.";
      default -> "Review your response and identify what the customer actually needed to hear.";
    };
  }

  private static class TurnCandidate {
    final RolePlayTurn turn;
    EvaluationCategory primaryCategory;
    int score = 0;
    int maxScore = 0;
    int priority = 0;
    final List<String> issues = new ArrayList<>();

    TurnCandidate(RolePlayTurn turn) {
      this.turn = turn;
    }

    void addCategory(EvaluationCategory cat, int score, int max) {
      // Take the category with the worst percentage
      int newPct = max > 0 ? score * 100 / max : 0;
      int currentPct = maxScore > 0 ? this.score * 100 / maxScore : 100;
      if (primaryCategory == null || newPct < currentPct) {
        primaryCategory = cat;
        this.score = score;
        this.maxScore = max;
      }
      // Priority: lower score% = higher priority = lower number
      priority += newPct;
    }

    void addIssue(String issue) {
      if (!issues.contains(issue)) issues.add(issue);
    }

    void addPriorityBoost(int delta) {
      priority += delta;
    }
  }
}
