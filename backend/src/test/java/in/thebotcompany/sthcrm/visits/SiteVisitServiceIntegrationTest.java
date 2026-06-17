package in.thebotcompany.sthcrm.visits;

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
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.visits.dto.CompleteSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.CreateSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.RescheduleSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.SiteVisitResponse;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.VisitOutcome;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import in.thebotcompany.sthcrm.visits.service.SiteVisitService;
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
 * Coverage for SiteVisitService schedule → complete / reschedule / no-show flow.
 *
 * <p>None of the tested methods read SecurityContextHolder; the service takes a UUID
 * currentUserId parameter and PipelineService.moveStage (called internally during
 * stage advancement) does the same. The two AMQP publishers swallow exceptions, so
 * RabbitMQ being absent in the test environment does not affect assertions.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class SiteVisitServiceIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  // Outside the V22/V25/Auth/Lead test phone ranges.
  static final String CREATOR_PHONE = "+919999999971";
  static final String EXECUTIVE_PHONE = "+919999999972";

  @Autowired private SiteVisitService visitService;
  @Autowired private SiteVisitRepository visitRepository;
  @Autowired private LeadRepository leadRepository;
  @Autowired private ProjectRepository projectRepository;
  @Autowired private UserRepository userRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  static UUID creatorUserId;
  static UUID executiveUserId;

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
                    u.setEmail("visit-creator@sth.in");
                    u.setPhone(CREATOR_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Creator@1234"));
                    u.setFullName("Visit Creator");
                    u.setRole(UserRole.SALES_HEAD);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();

      executiveUserId =
          userRepository
              .findByPhoneAndTenantId(EXECUTIVE_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("visit-executive@sth.in");
                    u.setPhone(EXECUTIVE_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Executive@1234"));
                    u.setFullName("Site Executive");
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
  private UUID projectId;

  @BeforeEach
  void setUpFreshLeadAndProject() {
    TenantContextHolder.setTenantId(TENANT_ID);

    Project project = new Project();
    project.setTenantId(TENANT_ID);
    project.setName("Visit Test Project");
    project.setCode("VISITPROJ-" + UUID.randomUUID().toString().substring(0, 8));
    project.setStatus(ProjectStatus.planning);
    projectId = projectRepository.save(project).getId();

    Lead lead = new Lead();
    lead.setTenantId(TENANT_ID);
    // displayId is required (NOT NULL on leads); a unique placeholder is fine for these tests.
    lead.setDisplayId("VIS-TEST-" + UUID.randomUUID().toString().substring(0, 6));
    lead.setFullName("Visit Test Lead");
    lead.setPhone("+919000000000");
    // phone_hash is NOT NULL length 64; any deterministic-shaped hex placeholder is OK,
    // none of the tested service methods exercise the dedup path.
    lead.setPhoneHash("0".repeat(64));
    // Skip email so sendVisitConfirmationEmail() short-circuits — the EmailService is
    // wired with a mock provider but we don't need to assert on it here.
    lead.setEmail(null);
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
  // createVisit — happy path: defaults, stage advancement
  // =========================================================
  @Test
  @Order(1)
  void createVisitAppliesDefaultsAndAdvancesLeadStage() {
    // Truncate to micros — Postgres TIMESTAMPTZ drops Java's nanosecond tail.
    Instant scheduledAt =
        Instant.now().plus(Duration.ofDays(2)).truncatedTo(ChronoUnit.MICROS);
    CreateSiteVisitRequest req =
        new CreateSiteVisitRequest(
            leadId,
            projectId,
            scheduledAt,
            null, // durationMinutes — should default to 60
            null, // assignedExecutiveUserId — should default to creator
            null,
            null,
            null,
            null,
            null,
            null);

    SiteVisitResponse resp = visitService.createVisit(req, creatorUserId);

    assertThat(resp).isNotNull();
    assertThat(resp.id()).isNotNull();

    SiteVisit saved = visitRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getLeadId()).isEqualTo(leadId);
    assertThat(saved.getProjectId()).isEqualTo(projectId);
    assertThat(saved.getScheduledAt()).isEqualTo(scheduledAt);
    assertThat(saved.getDurationMinutes()).isEqualTo(60);
    assertThat(saved.getStatus()).isEqualTo(VisitStatus.scheduled);
    assertThat(saved.getAssignedExecutiveUserId()).isEqualTo(creatorUserId);
    assertThat(saved.isTransportRequired()).isFalse();
    assertThat(saved.getTenantId()).isEqualTo(TENANT_ID);

    // Lead stage advances from fresh → site_visit_scheduled because fresh.ordinal()
    // is less than site_visit_scheduled.ordinal()
    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getCurrentStage()).isEqualTo(LeadStage.site_visit_scheduled);
  }

  // =========================================================
  // createVisit — rejects scheduledAt in the past
  // =========================================================
  @Test
  @Order(2)
  void createVisitRejectsPastScheduledAt() {
    Instant inThePast = Instant.now().minus(Duration.ofMinutes(1));
    CreateSiteVisitRequest req =
        new CreateSiteVisitRequest(
            leadId, projectId, inThePast, null, null, null, null, null, null, null, null);

    assertThatThrownBy(() -> visitService.createVisit(req, creatorUserId))
        .hasMessageContaining("past");
  }

  // =========================================================
  // createVisit — rejects nonexistent lead
  // =========================================================
  @Test
  @Order(3)
  void createVisitRejectsUnknownLead() {
    CreateSiteVisitRequest req =
        new CreateSiteVisitRequest(
            UUID.randomUUID(),
            projectId,
            Instant.now().plus(Duration.ofDays(1)),
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null);

    assertThatThrownBy(() -> visitService.createVisit(req, creatorUserId))
        .hasMessageContaining("Lead not found");
  }

  // =========================================================
  // createVisit — honors explicit assignedExecutiveUserId
  // =========================================================
  @Test
  @Order(4)
  void createVisitHonorsExplicitExecutive() {
    CreateSiteVisitRequest req =
        new CreateSiteVisitRequest(
            leadId,
            projectId,
            Instant.now().plus(Duration.ofDays(1)),
            90,
            executiveUserId,
            null,
            null,
            null,
            null,
            null,
            null);

    SiteVisitResponse resp = visitService.createVisit(req, creatorUserId);
    SiteVisit saved = visitRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getAssignedExecutiveUserId()).isEqualTo(executiveUserId);
    assertThat(saved.getDurationMinutes()).isEqualTo(90);
  }

  // =========================================================
  // completeVisit — status → done, lead stage advances to site_visited
  // =========================================================
  @Test
  @Order(5)
  void completeVisitMarksDoneAndAdvancesLeadStage() {
    SiteVisitResponse created =
        visitService.createVisit(
            new CreateSiteVisitRequest(
                leadId,
                projectId,
                Instant.now().plus(Duration.ofDays(1)),
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null),
            creatorUserId);

    CompleteSiteVisitRequest complete =
        new CompleteSiteVisitRequest(
            3, // attendeesActual
            null, // unitsShown
            "Customer loved the south-facing unit",
            5, // rating
            VisitOutcome.negotiation,
            "Send brochure",
            null,
            null);

    SiteVisitResponse resp = visitService.completeVisit(created.id(), complete, creatorUserId);

    SiteVisit saved = visitRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getStatus()).isEqualTo(VisitStatus.done);
    assertThat(saved.getCompletedAt()).isNotNull();
    assertThat(saved.getCustomerRating()).isEqualTo(5);
    assertThat(saved.getOutcome()).isEqualTo(VisitOutcome.negotiation);
    assertThat(saved.getAttendeesActual()).isEqualTo(3);

    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getCurrentStage()).isEqualTo(LeadStage.site_visited);
  }

  // =========================================================
  // completeVisit — rejects double-completion
  // =========================================================
  @Test
  @Order(6)
  void completeVisitRejectsDoubleCompletion() {
    SiteVisitResponse created =
        visitService.createVisit(
            new CreateSiteVisitRequest(
                leadId,
                projectId,
                Instant.now().plus(Duration.ofDays(1)),
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null),
            creatorUserId);

    CompleteSiteVisitRequest req =
        new CompleteSiteVisitRequest(
            null, null, null, null, VisitOutcome.undecided, null, null, null);

    visitService.completeVisit(created.id(), req, creatorUserId);

    assertThatThrownBy(() -> visitService.completeVisit(created.id(), req, creatorUserId))
        .hasMessageContaining("already completed");
  }

  // =========================================================
  // markNoShow — status → no_show with completedAt set
  // =========================================================
  @Test
  @Order(7)
  void markNoShowFlipsStatusAndTimestamps() {
    SiteVisitResponse created =
        visitService.createVisit(
            new CreateSiteVisitRequest(
                leadId,
                projectId,
                Instant.now().plus(Duration.ofDays(1)),
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null),
            creatorUserId);

    SiteVisitResponse resp = visitService.markNoShow(created.id(), creatorUserId);

    SiteVisit saved = visitRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getStatus()).isEqualTo(VisitStatus.no_show);
    assertThat(saved.getCompletedAt()).isNotNull();
  }

  // =========================================================
  // rescheduleVisit — old marked rescheduled, new visit takes the new time,
  // executive + project preserved
  // =========================================================
  @Test
  @Order(8)
  void rescheduleVisitClosesOldAndCreatesNew() {
    SiteVisitResponse created =
        visitService.createVisit(
            new CreateSiteVisitRequest(
                leadId,
                projectId,
                Instant.now().plus(Duration.ofDays(1)),
                null,
                executiveUserId,
                null,
                null,
                null,
                null,
                null,
                null),
            creatorUserId);

    Instant newAt = Instant.now().plus(Duration.ofDays(3)).truncatedTo(ChronoUnit.MICROS);
    SiteVisitResponse rescheduled =
        visitService.rescheduleVisit(
            created.id(),
            new RescheduleSiteVisitRequest(newAt, "Customer wants weekend slot"),
            creatorUserId);

    // The new visit is a fresh row, not the original
    assertThat(rescheduled.id()).isNotEqualTo(created.id());

    SiteVisit oldVisit =
        visitRepository.findByIdAndTenantId(created.id(), TENANT_ID).orElseThrow();
    assertThat(oldVisit.getStatus()).isEqualTo(VisitStatus.rescheduled);

    SiteVisit newVisit =
        visitRepository.findByIdAndTenantId(rescheduled.id(), TENANT_ID).orElseThrow();
    assertThat(newVisit.getStatus()).isEqualTo(VisitStatus.scheduled);
    assertThat(newVisit.getScheduledAt()).isEqualTo(newAt);
    assertThat(newVisit.getAssignedExecutiveUserId()).isEqualTo(executiveUserId);
    assertThat(newVisit.getProjectId()).isEqualTo(projectId);
    assertThat(newVisit.getLeadId()).isEqualTo(leadId);
    assertThat(newVisit.getInternalNotes()).contains("Customer wants weekend slot");
  }

  // =========================================================
  // rescheduleVisit — rejects past newScheduledAt
  // =========================================================
  @Test
  @Order(9)
  void rescheduleVisitRejectsPastNewTime() {
    SiteVisitResponse created =
        visitService.createVisit(
            new CreateSiteVisitRequest(
                leadId,
                projectId,
                Instant.now().plus(Duration.ofDays(1)),
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null),
            creatorUserId);

    assertThatThrownBy(
            () ->
                visitService.rescheduleVisit(
                    created.id(),
                    new RescheduleSiteVisitRequest(
                        Instant.now().minus(Duration.ofMinutes(1)), "oops"),
                    creatorUserId))
        .hasMessageContaining("past");
  }
}
