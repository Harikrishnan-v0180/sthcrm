package in.thebotcompany.p2crm.tasks.dto;

import in.thebotcompany.p2crm.tasks.entity.TaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record CompleteTaskRequest(
    @NotBlank String completionNotes,
    @NotNull TaskType nextTaskType,
    @NotNull Instant nextTaskScheduledFor,
    @NotNull Instant nextTaskDueBy,
    String nextTaskTitle,
    String nextTaskDescription) {}
