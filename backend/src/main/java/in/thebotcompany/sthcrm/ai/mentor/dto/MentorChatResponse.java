package in.thebotcompany.sthcrm.ai.mentor.dto;

import java.util.List;

public record MentorChatResponse(
    String reply, List<MentorToolCall> toolCalls, String model, int turns) {}
