package in.thebotcompany.sthcrm.tasks.controller;

import in.thebotcompany.sthcrm.tasks.dto.CompleteTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.CreateTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.MyDayResponse;
import in.thebotcompany.sthcrm.tasks.dto.OverdueCountResponse;
import in.thebotcompany.sthcrm.tasks.dto.RescheduleTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.SkipTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.TaskResponse;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import in.thebotcompany.sthcrm.tasks.service.TaskService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/tasks")
@Tag(name = "Tasks", description = "Task and follow-up management")
public class TaskController {

  private final TaskService taskService;

  public TaskController(TaskService taskService) {
    this.taskService = taskService;
  }

  @PostMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Create a new task")
  public ResponseEntity<TaskResponse> createTask(
      @Valid @RequestBody CreateTaskRequest request, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(taskService.createTask(request, currentUserId));
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "List tasks with filters")
  public ResponseEntity<Page<TaskResponse>> listTasks(
      @RequestParam(required = false) UUID leadId,
      @RequestParam(required = false) UUID assignedUserId,
      @RequestParam(required = false) TaskType type,
      @RequestParam(required = false) TaskStatus status,
      @RequestParam(required = false) Instant dateFrom,
      @RequestParam(required = false) Instant dateTo,
      @RequestParam(required = false, defaultValue = "false") boolean archived,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(
        taskService.listTasks(
            leadId, assignedUserId, type, status, dateFrom, dateTo, archived, pageable));
  }

  @PostMapping("/{id}/archive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Archive a task (hide from active lists; can be restored)")
  public ResponseEntity<TaskResponse> archiveTask(@PathVariable UUID id) {
    return ResponseEntity.ok(taskService.archiveTask(id));
  }

  @PostMapping("/{id}/unarchive")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Restore an archived task")
  public ResponseEntity<TaskResponse> unarchiveTask(@PathVariable UUID id) {
    return ResponseEntity.ok(taskService.unarchiveTask(id));
  }

  @GetMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'AUDITOR')")
  @Operation(summary = "Get task by ID")
  public ResponseEntity<TaskResponse> getTask(@PathVariable UUID id) {
    return ResponseEntity.ok(taskService.getTask(id));
  }

  @GetMapping("/my-day")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get my day tasks overview")
  public ResponseEntity<MyDayResponse> getMyDay(@AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(taskService.getMyDay(currentUserId));
  }

  @GetMapping("/overdue-count")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get overdue task count for current user")
  public ResponseEntity<OverdueCountResponse> getOverdueCount(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(taskService.getOverdueCount(currentUserId));
  }

  @PostMapping("/{id}/complete")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Complete a task with outcome")
  public ResponseEntity<TaskResponse> completeTask(
      @PathVariable UUID id,
      @Valid @RequestBody CompleteTaskRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(taskService.completeTask(id, request, currentUserId));
  }

  @PostMapping("/{id}/skip")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Skip a task with reason")
  public ResponseEntity<TaskResponse> skipTask(
      @PathVariable UUID id,
      @Valid @RequestBody SkipTaskRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(taskService.skipTask(id, request, currentUserId));
  }

  @PostMapping("/{id}/reschedule")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Reschedule a task")
  public ResponseEntity<TaskResponse> rescheduleTask(
      @PathVariable UUID id,
      @Valid @RequestBody RescheduleTaskRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(taskService.rescheduleTask(id, request, currentUserId));
  }

  @GetMapping("/lead/{leadId}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER')")
  @Operation(summary = "Get tasks for a lead")
  public ResponseEntity<List<TaskResponse>> getTasksByLead(@PathVariable UUID leadId) {
    return ResponseEntity.ok(taskService.getTasksByLead(leadId));
  }
}
