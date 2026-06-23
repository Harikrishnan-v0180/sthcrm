package in.thebotcompany.sthcrm.ai.roleplay.dto;

import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ConversationStartMode;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayDifficulty;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record SessionResponse(
    UUID id,
    UUID projectId,
    UUID scenarioId,
    UUID personaId,
    String scenarioName,
    String personaName,
    RolePlayDifficulty difficulty,
    String languageCode,
    AvatarGender avatarGender,
    ConversationStartMode conversationStartMode,
    int maximumDurationSeconds,
    RolePlayStatus status,
    EvaluationStatus evaluationStatus,
    Instant startedAt,
    Instant completedAt,
    Instant createdAt,
    List<TurnResponse> turns,
    TurnResponse openingTurn) {

  public static SessionResponse fromEntity(
      RolePlaySession s,
      String scenarioName,
      String personaName,
      List<TurnResponse> turns) {
    TurnResponse opening = turns.isEmpty() ? null : turns.get(0);
    return new SessionResponse(
        s.getId(),
        s.getProjectId(),
        s.getScenarioId(),
        s.getPersonaId(),
        scenarioName,
        personaName,
        s.getDifficulty(),
        s.getLanguageCode(),
        s.getAvatarGender(),
        s.getConversationStartMode(),
        s.getMaximumDurationSeconds(),
        s.getStatus(),
        s.getEvaluationStatus(),
        s.getStartedAt(),
        s.getCompletedAt(),
        s.getCreatedAt(),
        turns,
        opening);
  }
}
