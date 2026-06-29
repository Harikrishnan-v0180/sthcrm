package in.thebotcompany.p2crm.ai.roleplay.dto;

/** Performance band with count and percentage for the donut chart. */
public record DashboardBandDto(
    String band,
    String label,
    long count,
    double percentage
) {}
