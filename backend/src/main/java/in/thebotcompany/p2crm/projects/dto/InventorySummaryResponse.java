package in.thebotcompany.p2crm.projects.dto;

import java.util.Map;

public record InventorySummaryResponse(int totalUnits, Map<String, Long> countByStatus) {}
