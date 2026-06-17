package in.thebotcompany.sthcrm.leads.dto;

import java.util.UUID;

public record LeadScoringEvent(UUID tenantId, UUID leadId, String trigger) {}
