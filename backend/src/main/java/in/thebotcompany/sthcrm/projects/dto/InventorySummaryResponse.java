package in.thebotcompany.sthcrm.projects.dto;

import java.util.Map;

public record InventorySummaryResponse(int totalUnits, Map<String, Long> countByStatus) {}
