package in.thebotcompany.p2crm.ai.roleplay.dto;

/** Computed coaching insights for the analytics dashboard. */
public record DashboardInsightsDto(
    String strongestCategory,
    String strongestCategoryLabel,
    double strongestCategoryPct,
    String weakestCategory,
    String weakestCategoryLabel,
    double weakestCategoryPct,
    long employeesNeedingCoaching   // employees whose avg score < 60
) {}
