package in.thebotcompany.p2crm.leads.dto;

import jakarta.validation.constraints.NotBlank;

public record LeadNoteRequest(@NotBlank String noteText) {}
