package in.thebotcompany.sthcrm.leads.dto;

import jakarta.validation.constraints.NotBlank;

public record LeadNoteRequest(@NotBlank String noteText) {}
