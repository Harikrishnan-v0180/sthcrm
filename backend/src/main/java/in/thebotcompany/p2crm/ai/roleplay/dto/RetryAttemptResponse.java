package in.thebotcompany.p2crm.ai.roleplay.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RetryAttemptResponse(
    UUID id,
    UUID originalRoleplayTurnId,
    String originalResponse,
    String improvedResponse,
    int originalScore,
    int newScore,
    int improvement,
    List<String> improvedAreas,
    List<String> remainingIssues,
    String coachFeedback,
    Instant createdAt
) {
  @SuppressWarnings("unchecked")
  public static RetryAttemptResponse fromEntity(CoachRetryAttempt a, ObjectMapper mapper) {
    List<String> improved = List.of();
    List<String> remaining = List.of();
    try {
      if (a.getImprovedAreasJson() != null)
        improved = mapper.readValue(a.getImprovedAreasJson(), List.class);
      if (a.getRemainingIssuesJson() != null)
        remaining = mapper.readValue(a.getRemainingIssuesJson(), List.class);
    } catch (Exception ignored) {}
    return new RetryAttemptResponse(
        a.getId(),
        a.getOriginalRoleplayTurnId(),
        a.getOriginalResponse(),
        a.getImprovedResponse(),
        a.getOriginalScore(),
        a.getNewScore(),
        a.getImprovement(),
        improved,
        remaining,
        a.getCoachFeedback(),
        a.getCreatedAt()
    );
  }
}
