package in.thebotcompany.p2crm.ai.roleplay.dto;

public record CategoryAverageDto(
        String category,
        double averageScore,
        double maximumScore,
        double percentage
) {}
