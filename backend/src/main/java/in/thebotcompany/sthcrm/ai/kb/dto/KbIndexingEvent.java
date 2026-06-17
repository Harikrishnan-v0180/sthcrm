package in.thebotcompany.sthcrm.ai.kb.dto;

import java.util.UUID;

public record KbIndexingEvent(UUID documentId, UUID tenantId) {}
