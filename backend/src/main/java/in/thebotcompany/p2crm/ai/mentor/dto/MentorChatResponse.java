package in.thebotcompany.p2crm.ai.mentor.dto;

import java.util.List;

public record MentorChatResponse(
    String reply, List<MentorToolCall> toolCalls, String model, int turns) {}
