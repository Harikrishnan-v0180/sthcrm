package in.thebotcompany.sthcrm.ai.mentor.dto;

import in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorMessage;
import java.time.Instant;
import java.util.UUID;

public record MentorPersistedMessageResponse(
    UUID id,
    String role,
    String content,
    String toolCallsJson,
    String model,
    Integer turns,
    Instant createdAt) {

  public static MentorPersistedMessageResponse of(AiMentorMessage m) {
    return new MentorPersistedMessageResponse(
        m.getId(),
        m.getRole(),
        m.getContent(),
        m.getToolCallsJson(),
        m.getModel(),
        m.getTurns(),
        m.getCreatedAt());
  }
}
