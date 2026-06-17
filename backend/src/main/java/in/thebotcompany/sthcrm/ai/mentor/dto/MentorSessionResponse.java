package in.thebotcompany.sthcrm.ai.mentor.dto;

import in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession;
import java.time.Instant;
import java.util.UUID;

public record MentorSessionResponse(
    UUID id, String title, Instant createdAt, Instant updatedAt) {

  public static MentorSessionResponse of(AiMentorSession s) {
    return new MentorSessionResponse(s.getId(), s.getTitle(), s.getCreatedAt(), s.getUpdatedAt());
  }
}
