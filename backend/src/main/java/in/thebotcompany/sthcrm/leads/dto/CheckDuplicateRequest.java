package in.thebotcompany.sthcrm.leads.dto;

import jakarta.validation.constraints.NotBlank;

public record CheckDuplicateRequest(@NotBlank String phone) {}
