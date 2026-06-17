package in.thebotcompany.sthcrm.tasks;

import static org.assertj.core.api.Assertions.*;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.tasks.dto.CompleteTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.CreateTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.RescheduleTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.SkipTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.TaskResponse;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import in.thebotcompany.sthcrm.tasks.service.TaskService;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Coverage for TaskService — the "forced next action" loop is the most distinctive
 * piece of follow-up discipline in the CRM and warrants regression locking.
 *
 * <p>None of the tested methods read SecurityContextHolder. The single AMQP publisher
 * (NotificationEventPublisher) swallows exceptions so RabbitMQ absence is benign.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class TaskServiceIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  static final String CREATOR_PHONE = "+919999999961";
  static final String ASSIGNEE_PHONE = "+919999999962";

  @Autowired private TaskService taskService;
  @Autowired private TaskRepository taskRepository;
  @Autowired private LeadRepository leadRepository;
  @Autowired private UserRepository userRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  static UUID creatorUserId;
  static UUID assigneeUserId;

  @BeforeAll
  static void seedUsers(
      @Autowired UserRepository userRepository, @Autowired PasswordEncoder passwordEncoder) {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      creatorUserId =
          userRepository
              .findByPhoneAndTenantId(CREATOR_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("task-creator@sth.in");
                    u.setPhone(CREATOR_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Creator@1234"));
                    u.setFullName("Task Creator");
                    u.setRole(UserRole.SALES_HEAD);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();

      assigneeUserId =
          userRepository
              .findByPhoneAndTenantId(ASSIGNEE_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("task-assignee@sth.in");
                    u.setPhone(ASSIGNEE_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Assignee@1234"));
                    u.setFullName("Task Assignee");
                    u.setRole(UserRole.SALES_EXECUTIVE);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();
    } finally {
      TenantContextHolder.clear();
    }
  }

  private UUID leadId;

  @BeforeEach
  void seedFreshLead() {
    TenantContextHolder.setTenantId(TENANT_ID);

    Lead lead = new Lead();
    lead.setTenantId(TENANT_ID);
    lead.setDisplayId("TASK-TEST-" + UUID.randomUUID().toString().substring(0, 6));
    lead.setFullName("Task Test Lead");
    lead.setPhone("+919000000001");
    lead.setPhoneHash("0".repeat(64));
    lead.setSource("test");
    lead.setCurrentStage(LeadStage.fresh);
    lead.setCreatedByUserId(creatorUserId);
    lead.setAssignedToUserId(creatorUserId);
    leadId = leadRepository.save(lead).getId();
  }

  @AfterEach
  void clearTenant() {
    TenantContextHolder.clear();
  }

  // =========================================================
  // createTask — defaults assignee to creator, updates lead.nextFollowupAt
  // =========================================================
  @Test
  @Order(1)
  void createTaskDefaultsAssigneeAndUpdatesNextFollowup() {
    // Truncate to micros — Postgres TIMESTAMPTZ stores microsecond precision,
    // so the round-tripped value would lose Java's nanosecond tail and fail
    // a strict isEqualTo comparison.
    Instant scheduledFor = Instant.now().plus(Duration.ofHours(4)).truncatedTo(ChronoUnit.MICROS);
    Instant dueBy = scheduledFor.plus(Duration.ofHours(2));

    CreateTaskRequest req =
        new CreateTaskRequest(
            leadId,
            TaskType.followup_call,
            "Confirm slot",
            "Call to confirm site-visit timing",
            scheduledFor,
            dueBy,
            null // assignedUserId — default to creator
            );

    TaskResponse resp = taskService.createTask(req, creatorUserId);

    Task saved = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getAssignedUserId()).isEqualTo(creatorUserId);
    assertThat(saved.getCreatedByUserId()).isEqualTo(creatorUserId);
    assertThat(saved.getType()).isEqualTo(TaskType.followup_call);
    assertThat(saved.getTitle()).isEqualTo("Confirm slot");
    assertThat(saved.getStatus()).isEqualTo(TaskStatus.pending);
    assertThat(saved.getScheduledFor()).isEqualTo(scheduledFor);
    assertThat(saved.getDueBy()).isEqualTo(dueBy);
    assertThat(saved.getTenantId()).isEqualTo(TENANT_ID);

    // Side effect: lead.nextFollowupAt now mirrors the task's scheduledFor so
    // the dashboard "next touch" widget surfaces the right time.
    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getNextFollowupAt()).isEqualTo(scheduledFor);
  }

  // =========================================================
  // createTask — honors explicit assignedUserId
  // =========================================================
  @Test
  @Order(2)
  void createTaskHonorsExplicitAssignee() {
    Instant scheduledFor =
        Instant.now().plus(Duration.ofHours(2)).truncatedTo(ChronoUnit.MICROS);
    CreateTaskRequest req =
        new CreateTaskRequest(
            leadId,
            TaskType.followup_whatsapp,
            "Send catalogue",
            null,
            scheduledFor,
            scheduledFor.plus(Duration.ofHours(2)),
            assigneeUserId);

    TaskResponse resp = taskService.createTask(req, creatorUserId);
    Task saved = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getAssignedUserId()).isEqualTo(assigneeUserId);
    assertThat(saved.getCreatedByUserId()).isEqualTo(creatorUserId);
  }

  // =========================================================
  // createTask — rejects nonexistent lead
  // =========================================================
  @Test
  @Order(3)
  void createTaskRejectsUnknownLead() {
    CreateTaskRequest req =
        new CreateTaskRequest(
            UUID.randomUUID(),
            TaskType.custom,
            "phantom",
            null,
            Instant.now().plus(Duration.ofHours(1)),
            Instant.now().plus(Duration.ofHours(2)),
            null);

    assertThatThrownBy(() -> taskService.createTask(req, creatorUserId))
        .hasMessageContaining("Lead not found");
  }

  // =========================================================
  // completeTask — current task done, mandatory NEXT task created, chained
  // via nextTaskId, lead.nextFollowupAt now points at the next task
  // =========================================================
  @Test
  @Order(4)
  void completeTaskCreatesChainedNextTask() {
    Instant firstScheduledFor = Instant.now().plus(Duration.ofHours(1));
    TaskResponse first =
        taskService.createTask(
            new CreateTaskRequest(
                leadId,
                TaskType.followup_call,
                "First call",
                null,
                firstScheduledFor,
                firstScheduledFor.plus(Duration.ofHours(2)),
                null),
            creatorUserId);

    Instant nextScheduledFor =
        Instant.now().plus(Duration.ofDays(2)).truncatedTo(ChronoUnit.MICROS);
    CompleteTaskRequest complete =
        new CompleteTaskRequest(
            "Lead asked us to call again on Friday",
            TaskType.followup_call,
            nextScheduledFor,
            nextScheduledFor.plus(Duration.ofHours(2)),
            "Friday follow-up",
            "Walk through price breakdown");

    TaskResponse resp = taskService.completeTask(first.id(), complete, creatorUserId);

    Task done = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(done.getStatus()).isEqualTo(TaskStatus.done);
    assertThat(done.getCompletedAt()).isNotNull();
    assertThat(done.getCompletionNotes()).isEqualTo("Lead asked us to call again on Friday");
    assertThat(done.getNextTaskId()).isNotNull();

    Task next =
        taskRepository.findByIdAndTenantId(done.getNextTaskId(), TENANT_ID).orElseThrow();
    assertThat(next.getStatus()).isEqualTo(TaskStatus.pending);
    assertThat(next.getLeadId()).isEqualTo(leadId);
    assertThat(next.getAssignedUserId()).isEqualTo(done.getAssignedUserId());
    assertThat(next.getTitle()).isEqualTo("Friday follow-up");
    assertThat(next.getScheduledFor()).isEqualTo(nextScheduledFor);

    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getNextFollowupAt()).isEqualTo(nextScheduledFor);
  }

  // =========================================================
  // completeTask — falls back to "Follow-up: <title>" when no nextTaskTitle
  // =========================================================
  @Test
  @Order(5)
  void completeTaskDefaultsNextTaskTitleFromPrevious() {
    Instant firstScheduledFor = Instant.now().plus(Duration.ofHours(1));
    TaskResponse first =
        taskService.createTask(
            new CreateTaskRequest(
                leadId,
                TaskType.followup_call,
                "Initial outreach",
                null,
                firstScheduledFor,
                firstScheduledFor.plus(Duration.ofHours(1)),
                null),
            creatorUserId);

    Instant nextScheduledFor = Instant.now().plus(Duration.ofDays(1));
    CompleteTaskRequest complete =
        new CompleteTaskRequest(
            "Spoke briefly",
            TaskType.followup_call,
            nextScheduledFor,
            nextScheduledFor.plus(Duration.ofHours(1)),
            null, // no explicit title
            null);

    TaskResponse resp = taskService.completeTask(first.id(), complete, creatorUserId);
    Task done = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    Task next =
        taskRepository.findByIdAndTenantId(done.getNextTaskId(), TENANT_ID).orElseThrow();
    assertThat(next.getTitle()).isEqualTo("Follow-up: Initial outreach");
  }

  // =========================================================
  // completeTask — rejects double-completion
  // =========================================================
  @Test
  @Order(6)
  void completeTaskRejectsDoubleCompletion() {
    Instant firstScheduledFor = Instant.now().plus(Duration.ofHours(1));
    TaskResponse first =
        taskService.createTask(
            new CreateTaskRequest(
                leadId,
                TaskType.custom,
                "One-and-done",
                null,
                firstScheduledFor,
                firstScheduledFor.plus(Duration.ofHours(1)),
                null),
            creatorUserId);

    Instant nextScheduledFor = Instant.now().plus(Duration.ofDays(1));
    CompleteTaskRequest req =
        new CompleteTaskRequest(
            "done",
            TaskType.custom,
            nextScheduledFor,
            nextScheduledFor.plus(Duration.ofHours(1)),
            null,
            null);

    taskService.completeTask(first.id(), req, creatorUserId);

    assertThatThrownBy(() -> taskService.completeTask(first.id(), req, creatorUserId))
        .hasMessageContaining("already completed");
  }

  // =========================================================
  // skipTask — status → skipped, reason saved
  // =========================================================
  @Test
  @Order(7)
  void skipTaskMarksSkippedAndCapturesReason() {
    Instant scheduledFor = Instant.now().plus(Duration.ofHours(1));
    TaskResponse created =
        taskService.createTask(
            new CreateTaskRequest(
                leadId,
                TaskType.followup_call,
                "Skipthis",
                null,
                scheduledFor,
                scheduledFor.plus(Duration.ofHours(1)),
                null),
            creatorUserId);

    TaskResponse resp =
        taskService.skipTask(
            created.id(), new SkipTaskRequest("Customer asked to pause for a week"), creatorUserId);

    Task saved = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getStatus()).isEqualTo(TaskStatus.skipped);
    assertThat(saved.getSkipReason()).isEqualTo("Customer asked to pause for a week");
    assertThat(saved.getCompletedAt()).isNotNull();
  }

  // =========================================================
  // rescheduleTask — updates times + lead.nextFollowupAt; flips overdue→pending
  // =========================================================
  @Test
  @Order(8)
  void rescheduleTaskUpdatesTimesAndResetsOverdueStatus() {
    Instant originallyAt = Instant.now().plus(Duration.ofHours(1));
    TaskResponse created =
        taskService.createTask(
            new CreateTaskRequest(
                leadId,
                TaskType.followup_call,
                "Reschedule me",
                null,
                originallyAt,
                originallyAt.plus(Duration.ofHours(1)),
                null),
            creatorUserId);

    // Force-flip to overdue to verify the reschedule resets it. (In real life
    // a scheduled job sweeps tasks past dueBy into overdue; we shortcut that.)
    Task forced = taskRepository.findByIdAndTenantId(created.id(), TENANT_ID).orElseThrow();
    forced.setStatus(TaskStatus.overdue);
    taskRepository.save(forced);

    Instant newScheduledFor =
        Instant.now().plus(Duration.ofDays(2)).truncatedTo(ChronoUnit.MICROS);
    Instant newDueBy = newScheduledFor.plus(Duration.ofHours(2));
    TaskResponse resp =
        taskService.rescheduleTask(
            created.id(),
            new RescheduleTaskRequest(newScheduledFor, newDueBy, "Customer asked to push"),
            creatorUserId);

    Task saved = taskRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getScheduledFor()).isEqualTo(newScheduledFor);
    assertThat(saved.getDueBy()).isEqualTo(newDueBy);
    assertThat(saved.getStatus()).isEqualTo(TaskStatus.pending);

    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getNextFollowupAt()).isEqualTo(newScheduledFor);
  }
}
