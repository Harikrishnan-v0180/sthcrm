package in.thebotcompany.sthcrm.leads.dto;

import java.util.List;

public record CheckDuplicateResponse(boolean duplicateFound, List<LeadResponse> existingLeads) {}
