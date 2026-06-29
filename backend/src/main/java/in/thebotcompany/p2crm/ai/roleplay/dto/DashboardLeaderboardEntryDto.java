package in.thebotcompany.p2crm.ai.roleplay.dto;

/** Single row in the Team Leaderboard. */
public record DashboardLeaderboardEntryDto(
    int rank,
    String employeeId,
    String employeeName,
    String initials,
    long sessions,
    double averageScore,
    int bestScore,
    String lastSessionAt        // ISO-8601 Instant string, null if never
) {}
