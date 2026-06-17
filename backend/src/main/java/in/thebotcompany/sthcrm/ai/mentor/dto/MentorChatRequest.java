package in.thebotcompany.sthcrm.ai.mentor.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;
import java.util.UUID;

public record MentorChatRequest(
    @NotBlank(message = "Message is required") String message,
    /** Prior turns in this conversation (oldest → newest). Empty for a fresh chat. */
    List<MentorMessage> history,
    /**
     * Optional. If supplied, user + assistant turns are persisted to that session and the
     * session's updatedAt is bumped. If null, the call is stateless (legacy behavior).
     */
    UUID sessionId) {}
