package in.thebotcompany.p2crm.leads.dto;

import java.util.List;

public record CheckDuplicateResponse(boolean duplicateFound, List<LeadResponse> existingLeads) {}
