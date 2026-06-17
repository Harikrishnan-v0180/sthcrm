package in.thebotcompany.sthcrm.tasks.dto;

import jakarta.validation.constraints.NotBlank;

public record SkipTaskRequest(@NotBlank String skipReason) {}
