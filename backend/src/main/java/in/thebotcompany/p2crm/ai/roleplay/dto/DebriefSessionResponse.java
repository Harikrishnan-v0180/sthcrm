package in.thebotcompany.p2crm.ai.roleplay.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachDebriefService.DebriefState;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public record DebriefSessionResponse(
    UUID id,
    UUID roleplaySessionId,
    String status,
    String currentStage,
    UUID selectedWeakTurnId,
    String languageCode,
    Instant startedAt,
    Instant completedAt,
    Instant createdAt,
    List<DebriefTurnResponse> turns,
    List<WeakTurnResponse> weakTurns,
    WeakTurnResponse selectedWeakTurn,
    RetryAttemptResponse latestRetry,
    // Voice profile — read-only, never accepted from the browser.
    // Null when the original session used browser TTS.
    String coachVoiceProvider,
    String coachVoiceModel,
    String coachVoiceSpeaker,
    String coachVoiceLanguage,
    String voiceProfileSource
) {
  public static DebriefSessionResponse fromState(DebriefState state, ObjectMapper mapper) {
    CoachDebriefSession d = state.debrief();
    List<DebriefTurnResponse> turns = state.turns().stream()
        .map(DebriefTurnResponse::fromEntity).toList();
    List<WeakTurnResponse> weakTurns = state.weakTurns().stream()
        .map(WeakTurnResponse::fromWeakTurn).toList();
    WeakTurnResponse selected = state.selectedWeakTurn() != null
        ? WeakTurnResponse.fromWeakTurn(state.selectedWeakTurn()) : null;
    RetryAttemptResponse retry = state.latestRetry()
        .map(a -> RetryAttemptResponse.fromEntity(a, mapper)).orElse(null);
    String currentStage = d.getCurrentStage() != null ? d.getCurrentStage().name() : "OPENING";
    return new DebriefSessionResponse(
        d.getId(), d.getRoleplaySessionId(), d.getStatus().name(),
        currentStage, d.getSelectedWeakTurnId(), d.getLanguageCode(),
        d.getStartedAt(), d.getCompletedAt(), d.getCreatedAt(),
        turns, weakTurns, selected, retry,
        d.getCoachVoiceProvider(), d.getCoachVoiceModel(),
        d.getCoachVoiceSpeaker(), d.getCoachVoiceLanguage(),
        d.getVoiceProfileSource());
  }
}
