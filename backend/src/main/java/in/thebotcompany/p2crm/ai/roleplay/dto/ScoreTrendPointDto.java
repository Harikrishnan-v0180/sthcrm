package in.thebotcompany.p2crm.ai.roleplay.dto;

public record ScoreTrendPointDto(
        String week,
        double averageScore,
        long sessionCount
) {}
