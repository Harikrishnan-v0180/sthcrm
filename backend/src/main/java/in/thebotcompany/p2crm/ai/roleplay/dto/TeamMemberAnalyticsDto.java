package in.thebotcompany.p2crm.ai.roleplay.dto;

public record TeamMemberAnalyticsDto(
        String employeeId,
        String employeeName,
        long totalSessions,
        double averageScore,
        int bestScore,
        String lastSessionAt
) {}
