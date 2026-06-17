package in.thebotcompany.sthcrm.tasks.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.tasks.dto.CompleteTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.CreateTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.MyDayResponse;
import in.thebotcompany.sthcrm.tasks.dto.OverdueCountResponse;
import in.thebotcompany.sthcrm.tasks.dto.RescheduleTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.SkipTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.TaskResponse;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskReminder;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import in.thebotcompany.sthcrm.tasks.repo.TaskReminderRepository;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  private final TaskRepository taskRepository;
  private final TaskReminderRepository reminderRepository;
  private final LeadRepository leadRepository;
  private final UserRepository userRepository;
  private final NotificationEventPublisher notificationEventPublisher;

  public TaskService(
      TaskRepository taskRepository,
      TaskReminderRepository reminderRepository,
      LeadRepository leadRepository,
      UserRepository userRepository,
      NotificationEventPublisher notificationEventPublisher) {
    this.taskRepository = taskRepository;
    this.reminderRepository = reminderRepository;
    this.leadRepository = leadRepository;
    this.userRepository = userRepository;
    this.notificationEventPublisher = notificationEventPublisher;
  }

  @Transactional
  public TaskResponse createTask(CreateTaskRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Lead lead =
        leadRepository
            .findByIdAndTenantId(request.leadId(), tenantId)
            .orElseThrow(() -> new TaskException("Lead not found", HttpStatus.NOT_FOUND));

    UUID assignedUserId =
        request.assignedUserId() != null ? request.assignedUserId() : currentUserId;

    userRepository
        .findByIdAndTenantId(assignedUserId, tenantId)
        .orElseThrow(() -> new TaskException("Assigned user not found", HttpStatus.NOT_FOUND));

    Task task = new Task();
    task.setTenantId(tenantId);
    task.setLeadId(request.leadId());
    task.setAssignedUserId(assignedUserId);
    task.setCreatedByUserId(currentUserId);
    task.setType(request.type());
    task.setTitle(request.title());
    task.setDescription(request.description());
    task.setScheduledFor(request.scheduledFor());
    task.setDueBy(request.dueBy());

    task = taskRepository.save(task);

    // Update lead's next follow-up date
    lead.setNextFollowupAt(request.scheduledFor());
    leadRepository.save(lead);

    // Create reminder 30 minutes before
    createReminder(task.getId(), task.getScheduledFor());

    // Notify assignee (unless self-assigned)
    if (!assignedUserId.equals(currentUserId)) {
      notificationEventPublisher.publish(
          new NotificationEvent(
              tenantId,
              assignedUserId,
              NotificationType.TASK_CREATED,
              "New task: " + task.getTitle(),
              "Due by " + task.getDueBy(),
              "task",
              task.getId()));
    }

    return toResponse(task);
  }

  @Transactional(readOnly = true)
  public Page<TaskResponse> listTasks(
      UUID leadId,
      UUID assignedUserId,
      TaskType type,
      TaskStatus status,
      Instant dateFrom,
      Instant dateTo,
      boolean archivedOnly,
      Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return taskRepository
        .findByTenantFiltered(
            tenantId,
            leadId,
            assignedUserId,
            type != null ? type.name() : null,
            status != null ? status.name() : null,
            dateFrom,
            dateTo,
            archivedOnly,
            pageable)
        .map(this::toResponse);
  }

  @Transactional
  public TaskResponse archiveTask(UUID taskId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));
    if (task.getArchivedAt() == null) {
      task.setArchivedAt(Instant.now());
      task = taskRepository.save(task);
    }
    return toResponse(task);
  }

  @Transactional
  public TaskResponse unarchiveTask(UUID taskId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));
    if (task.getArchivedAt() != null) {
      task.setArchivedAt(null);
      task = taskRepository.save(task);
    }
    return toResponse(task);
  }

  @Transactional(readOnly = true)
  public TaskResponse getTask(UUID taskId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));
    return toResponse(task);
  }

  @Transactional(readOnly = true)
  public MyDayResponse getMyDay(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    LocalDate today = LocalDate.now(IST);
    Instant todayStart = today.atStartOfDay(IST).toInstant();
    Instant todayEnd = today.plusDays(1).atStartOfDay(IST).toInstant();

    List<Task> myDayTasks = taskRepository.findMyDayTasks(tenantId, userId, todayStart, todayEnd);

    Instant twoHoursFromNow = Instant.now().plus(Duration.ofHours(2));

    List<TaskResponse> overdue =
        myDayTasks.stream()
            .filter(t -> t.getStatus() == TaskStatus.overdue)
            .map(this::toResponse)
            .toList();

    List<TaskResponse> now =
        myDayTasks.stream()
            .filter(
                t ->
                    t.getStatus() == TaskStatus.pending
                        && t.getScheduledFor().isBefore(twoHoursFromNow))
            .map(this::toResponse)
            .toList();

    List<TaskResponse> later =
        myDayTasks.stream()
            .filter(
                t ->
                    t.getStatus() == TaskStatus.pending
                        && !t.getScheduledFor().isBefore(twoHoursFromNow))
            .map(this::toResponse)
            .toList();

    return new MyDayResponse(overdue, now, later, overdue.size(), now.size() + later.size());
  }

  @Transactional
  public TaskResponse completeTask(UUID taskId, CompleteTaskRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));

    if (task.getStatus() == TaskStatus.done) {
      throw new TaskException("Task is already completed");
    }

    // Complete the current task
    task.setStatus(TaskStatus.done);
    task.setCompletedAt(Instant.now());
    task.setCompletionNotes(request.completionNotes());

    // Create the mandatory next task (forced next action)
    Task nextTask = new Task();
    nextTask.setTenantId(tenantId);
    nextTask.setLeadId(task.getLeadId());
    nextTask.setAssignedUserId(task.getAssignedUserId());
    nextTask.setCreatedByUserId(currentUserId);
    nextTask.setType(request.nextTaskType());
    nextTask.setTitle(
        request.nextTaskTitle() != null && !request.nextTaskTitle().isBlank()
            ? request.nextTaskTitle()
            : "Follow-up: " + task.getTitle());
    nextTask.setDescription(request.nextTaskDescription());
    nextTask.setScheduledFor(request.nextTaskScheduledFor());
    nextTask.setDueBy(request.nextTaskDueBy());

    nextTask = taskRepository.save(nextTask);

    // Chain tasks
    task.setNextTaskId(nextTask.getId());
    task = taskRepository.save(task);

    // Update lead's next follow-up date
    Lead lead = leadRepository.findByIdAndTenantId(task.getLeadId(), tenantId).orElse(null);
    if (lead != null) {
      lead.setNextFollowupAt(request.nextTaskScheduledFor());
      leadRepository.save(lead);
    }

    // Create reminder for the next task
    createReminder(nextTask.getId(), nextTask.getScheduledFor());

    return toResponse(task);
  }

  @Transactional
  public TaskResponse skipTask(UUID taskId, SkipTaskRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));

    task.setStatus(TaskStatus.skipped);
    task.setSkipReason(request.skipReason());
    task.setCompletedAt(Instant.now());

    task = taskRepository.save(task);
    return toResponse(task);
  }

  @Transactional
  public TaskResponse rescheduleTask(
      UUID taskId, RescheduleTaskRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Task task =
        taskRepository
            .findByIdAndTenantId(taskId, tenantId)
            .orElseThrow(() -> new TaskException("Task not found", HttpStatus.NOT_FOUND));

    task.setScheduledFor(request.newScheduledFor());
    task.setDueBy(request.newDueBy());

    // Reset overdue status back to pending if rescheduling
    if (task.getStatus() == TaskStatus.overdue) {
      task.setStatus(TaskStatus.pending);
    }

    task = taskRepository.save(task);

    // Update lead's next follow-up date
    Lead lead = leadRepository.findByIdAndTenantId(task.getLeadId(), tenantId).orElse(null);
    if (lead != null) {
      lead.setNextFollowupAt(request.newScheduledFor());
      leadRepository.save(lead);
    }

    // Create new reminder
    createReminder(task.getId(), task.getScheduledFor());

    return toResponse(task);
  }

  @Transactional(readOnly = true)
  public List<TaskResponse> getTasksByLead(UUID leadId) {
    return taskRepository.findByLeadIdAndDeletedAtIsNullOrderByScheduledForDesc(leadId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public OverdueCountResponse getOverdueCount(UUID userId) {
    long count =
        taskRepository.countByAssignedUserIdAndStatusAndDeletedAtIsNull(userId, TaskStatus.overdue);
    return new OverdueCountResponse(count);
  }

  private void createReminder(UUID taskId, Instant scheduledFor) {
    Instant reminderTime = scheduledFor.minus(Duration.ofMinutes(30));
    if (reminderTime.isBefore(Instant.now())) {
      return;
    }

    TaskReminder reminder = new TaskReminder();
    reminder.setTaskId(taskId);
    reminder.setChannel("push");
    reminder.setScheduledAt(reminderTime);
    reminderRepository.save(reminder);
  }

  private TaskResponse toResponse(Task task) {
    UUID tenantId = TenantContextHolder.getTenantId();

    String leadDisplayId = "";
    String leadName = "";
    Lead lead = leadRepository.findByIdAndTenantId(task.getLeadId(), tenantId).orElse(null);
    if (lead != null) {
      leadDisplayId = lead.getDisplayId();
      leadName = lead.getFullName();
    }

    String assignedUserName =
        userRepository
            .findByIdAndTenantId(task.getAssignedUserId(), tenantId)
            .map(User::getFullName)
            .orElse("");

    String createdByUserName =
        userRepository
            .findByIdAndTenantId(task.getCreatedByUserId(), tenantId)
            .map(User::getFullName)
            .orElse("");

    return TaskResponse.fromEntity(
        task, leadDisplayId, leadName, assignedUserName, createdByUserName);
  }
}
