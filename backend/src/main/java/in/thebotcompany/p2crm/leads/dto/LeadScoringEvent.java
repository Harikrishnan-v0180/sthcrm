package in.thebotcompany.p2crm.leads.dto;

import java.util.UUID;

public record LeadScoringEvent(UUID tenantId, UUID leadId, String trigger) {}
