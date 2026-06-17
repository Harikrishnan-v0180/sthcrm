package in.thebotcompany.sthcrm.ai.mentor.dto;

import java.util.Map;

/**
 * A tool the model invoked during this turn. Surfaced to the UI so the user sees what data was
 * looked up (e.g. "Searched leads in negotiation stage → 4 results").
 */
public record MentorToolCall(String name, Map<String, Object> input, String summary) {}
