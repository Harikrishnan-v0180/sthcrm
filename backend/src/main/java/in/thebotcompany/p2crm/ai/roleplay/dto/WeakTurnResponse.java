package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.p2crm.ai.roleplay.service.WeakTurnDetectionService.WeakTurn;
import java.util.List;
import java.util.UUID;

public record WeakTurnResponse(
    UUID turnId,
    int turnSequence,
    String customerQuestion,
    String employeeResponse,
    String category,
    int originalScore,
    int maximumScore,
    int scorePercent,
    List<String> issues,
    String coachingRecommendation
) {
  public static WeakTurnResponse fromWeakTurn(WeakTurn w) {
    return new WeakTurnResponse(
        w.turnId(),
        w.turnSequence(),
        w.customerQuestion(),
        w.employeeResponse(),
        w.category() != null ? w.category().name() : null,
        w.originalScore(),
        w.maximumScore(),
        w.scorePercent(),
        w.issues(),
        w.coachingRecommendation()
    );
  }
}
