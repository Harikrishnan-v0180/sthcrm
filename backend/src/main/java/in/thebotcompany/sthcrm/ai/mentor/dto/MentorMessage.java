package in.thebotcompany.sthcrm.ai.mentor.dto;

/**
 * One conversation turn. Stateless: the frontend ships the entire history each turn so the
 * server has no session state.
 *
 * <p>role: "user" or "assistant" content: plain text (markdown) for either side.
 */
public record MentorMessage(String role, String content) {}
