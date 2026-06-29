package in.thebotcompany.p2crm.ai.roleplay.dto;

/** One data-point in the score trend chart (daily / weekly / monthly bucket). */
public record DashboardScoreTrendDto(
    String bucket,          // ISO date: "2026-06-16" (daily), "2026-06-16" (week-start), "2026-06" (monthly)
    String bucketLabel,     // display label: "16 Jun", "16–22 Jun", "Jun 2026"
    double averageScore,
    long sessionCount,
    int participantCount
) {}
