package in.thebotcompany.p2crm.tasks.dto;

import jakarta.validation.constraints.NotBlank;

public record SkipTaskRequest(@NotBlank String skipReason) {}
