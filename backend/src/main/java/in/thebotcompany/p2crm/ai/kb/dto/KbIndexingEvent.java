package in.thebotcompany.p2crm.ai.kb.dto;

import java.util.UUID;

public record KbIndexingEvent(UUID documentId, UUID tenantId) {}
