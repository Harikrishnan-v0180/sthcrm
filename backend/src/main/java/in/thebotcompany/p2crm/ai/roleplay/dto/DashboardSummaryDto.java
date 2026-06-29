package in.thebotcompany.p2crm.ai.roleplay.dto;

/** KPI summary for the analytics dashboard header cards. */
public record DashboardSummaryDto(
    long sessionsCompleted,
    Double sessionsChangePct,          // null when comparison is unavailable (e.g. range=all)
    double averageScore,
    Double averageScoreChangePts,      // null when unavailable
    long participants,
    Long participantsChange,           // null when unavailable
    Integer topScore,                  // null when no evaluated sessions exist
    String topScoreEmployeeId,
    String topScoreEmployeeName,
    boolean comparisonAvailable
) {}
