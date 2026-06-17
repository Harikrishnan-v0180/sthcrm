package in.thebotcompany.sthcrm.tasks.dto;

import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public record CreateTaskRequest(
    @NotNull UUID leadId,
    @NotNull TaskType type,
    @NotBlank String title,
    String description,
    @NotNull Instant scheduledFor,
    @NotNull Instant dueBy,
    UUID assignedUserId) {}
