package in.thebotcompany.sthcrm.ai.dto;

import java.util.UUID;

public record AnalysisEvent(UUID callLogId, UUID transcriptId, UUID tenantId) {}
