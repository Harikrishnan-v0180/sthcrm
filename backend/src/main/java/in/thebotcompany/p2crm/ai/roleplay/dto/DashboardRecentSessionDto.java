package in.thebotcompany.p2crm.ai.roleplay.dto;

/** Single row in the Recent Sessions list with denormalised display names. */
public record DashboardRecentSessionDto(
    String id,
    String employeeName,
    String scenarioName,
    String personaName,
    String projectName,
    String difficulty,
    String languageCode,
    Long durationSeconds,       // null when session is not yet completed
    Integer overallScore,       // null when evaluation is pending or failed
    String performanceBand,     // null when not evaluated
    String status,
    String evaluationStatus,
    String completedAt          // ISO-8601, null when not completed
) {}
