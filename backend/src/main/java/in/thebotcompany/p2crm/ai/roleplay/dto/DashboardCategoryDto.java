package in.thebotcompany.p2crm.ai.roleplay.dto;

/** Per-category performance for the horizontal bar chart. */
public record DashboardCategoryDto(
    String category,
    String label,
    double averageScore,
    double maximumScore,
    double percentage
) {}
