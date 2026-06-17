package in.thebotcompany.sthcrm.leads;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadResponse;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateRequest;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateResponse;
import in.thebotcompany.sthcrm.leads.dto.CreateLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadResponse;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadAssignmentHistory;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadAssignmentHistoryRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.service.LeadService;
import java.util.List;
import java.util.Set;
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
 * Coverage for the LeadService methods that do NOT require a populated SecurityContext:
 * createLead, checkDuplicate, and assignLead. Role-gated methods (listLeads, updateLead,
 * archiveLead, getTimeline, addNote, getScoreHistory) call extractRole() / verifyAccess()
 * and are exercised through MockMvc layer tests instead.
 *
 * <p>The two AMQP publishers (LeadScoringEventPublisher, NotificationEventPublisher) both
 * swallow exceptions, so RabbitMQ being absent in the test environment does not affect
 * these assertions.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class LeadServiceIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  // Phones picked outside the V22/V25 seeded range (+919876543210..14) and outside
  // AuthIntegrationTest's range (+919876543220..22, 299) to keep tests independent.
  static final String CREATOR_PHONE = "+919999999991";
  static final String ASSIGNEE_PHONE = "+919999999992";

  @Autowired private LeadService leadService;
  @Autowired private LeadRepository leadRepository;
  @Autowired private LeadAssignmentHistoryRepository assignmentHistoryRepository;
  @Autowired private UserRepository userRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  static UUID creatorUserId;
  static UUID assigneeUserId;

  @BeforeAll
  static void seedUsers(
      @Autowired UserRepository userRepository, @Autowired PasswordEncoder passwordEncoder) {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      // Idempotent seeding: if a previous test class in the same Testcontainer run
      // already inserted these phones, reuse them rather than violating V26's
      // (tenant_id, phone) unique constraint.
      creatorUserId =
          userRepository
              .findByPhoneAndTenantId(CREATOR_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("lead-creator@sth.in");
                    u.setPhone(CREATOR_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Creator@1234"));
                    u.setFullName("Lead Creator");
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
                    u.setEmail("lead-assignee@sth.in");
                    u.setPhone(ASSIGNEE_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Assignee@1234"));
                    u.setFullName("Lead Assignee");
                    u.setRole(UserRole.SALES_EXECUTIVE);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();
    } finally {
      TenantContextHolder.clear();
    }
  }

  @BeforeEach
  void setTenant() {
    TenantContextHolder.setTenantId(TENANT_ID);
  }

  @AfterEach
  void clearTenant() {
    TenantContextHolder.clear();
  }

  // =========================================================
  // createLead — happy path: defaults, normalization, display id
  // =========================================================
  @Test
  @Order(1)
  void createLeadAppliesDefaultsAndNormalizesPhone() {
    CreateLeadRequest req =
        new CreateLeadRequest(
            "Ramesh Iyer",
            "9876500001", // 10-digit, no country code
            "ramesh@example.in",
            null, // altPhone
            null, // projectId
            "facebook",
            null, // sourceId
            null, // campaignId
            5_000_000L, // budgetMin
            8_000_000L, // budgetMax
            "2BHK",
            "EAST",
            "3-6 months",
            LeadTemperature.warm,
            null, // nextFollowupAt
            Set.of("hot-area", "prelaunch"),
            null // assignedToUserId — default to creator
            );

    LeadResponse resp = leadService.createLead(req, creatorUserId);

    assertThat(resp).isNotNull();
    assertThat(resp.id()).isNotNull();

    Lead saved = leadRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getFullName()).isEqualTo("Ramesh Iyer");
    // Phone normalized to +91 prefix
    assertThat(saved.getPhone()).isEqualTo("+919876500001");
    assertThat(saved.getPhoneHash()).hasSize(64); // SHA-256 hex
    assertThat(saved.getCurrentStage()).isEqualTo(LeadStage.fresh);
    // Don't assert on temperature: createLead() runs LeadScoringService
    // synchronously after the insert and the scorer overwrites whatever the
    // form supplied based on attributes-derived heuristics. A brand-new lead
    // with no interactions reliably scores as `cold` regardless of the
    // form-supplied value.
    assertThat(saved.getTenantId()).isEqualTo(TENANT_ID);
    assertThat(saved.getCreatedByUserId()).isEqualTo(creatorUserId);
    // No explicit assignee → default to creator (so the lead never lands
    // unassigned and falls off "my leads" filters)
    assertThat(saved.getAssignedToUserId()).isEqualTo(creatorUserId);
    assertThat(saved.getDisplayId()).isNotBlank();
    // Tags survive the round-trip
    assertThat(saved.getTags()).containsExactlyInAnyOrder("hot-area", "prelaunch");
  }

  // =========================================================
  // createLead — explicit assignedToUserId wins over the default
  // =========================================================
  @Test
  @Order(2)
  void createLeadHonorsExplicitAssignee() {
    CreateLeadRequest req =
        new CreateLeadRequest(
            "Priya Nair",
            "9876500002",
            null,
            null,
            null,
            "instagram",
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            LeadTemperature.cold,
            null,
            null,
            assigneeUserId // explicit assignment
            );

    LeadResponse resp = leadService.createLead(req, creatorUserId);

    Lead saved = leadRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
    assertThat(saved.getCreatedByUserId()).isEqualTo(creatorUserId);
    assertThat(saved.getAssignedToUserId()).isEqualTo(assigneeUserId);
  }

  // =========================================================
  // checkDuplicate — different input formats hash to the same value
  // and find the existing lead
  // =========================================================
  @Test
  @Order(3)
  void checkDuplicateMatchesAcrossPhoneFormats() {
    // Seed a lead with a 10-digit input — gets stored as +919876500003
    leadService.createLead(
        new CreateLeadRequest(
            "Anil Kumar",
            "9876500003",
            null,
            null,
            null,
            "walkin",
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null),
        creatorUserId);

    // Same number, different input formats — should all collide on phone_hash
    // Leading-0 form ("09876500003") deliberately omitted — normalizePhone()
    // doesn't strip a leading 0 today and the service is shipping with that
    // behaviour. If product later decides Indian carriers' leading-0 form
    // should also collapse, this list grows and the static helper changes.
    for (String variant : List.of("9876500003", "+919876500003", "919876500003")) {
      CheckDuplicateResponse dup =
          leadService.checkDuplicate(new CheckDuplicateRequest(variant));
      assertThat(dup.duplicateFound())
          .as("expected duplicate for input format <%s>", variant)
          .isTrue();
      assertThat(dup.existingLeads()).isNotEmpty();
    }
  }

  // =========================================================
  // checkDuplicate — no existing match returns isDuplicate=false
  // =========================================================
  @Test
  @Order(4)
  void checkDuplicateReturnsFalseForNovelPhone() {
    CheckDuplicateResponse dup =
        leadService.checkDuplicate(new CheckDuplicateRequest("9000000099"));
    assertThat(dup.duplicateFound()).isFalse();
    assertThat(dup.existingLeads()).isEmpty();
  }

  // =========================================================
  // assignLead — writes a history row and updates the lead
  // =========================================================
  @Test
  @Order(5)
  void assignLeadCreatesHistoryAndUpdatesAssignee() {
    LeadResponse created =
        leadService.createLead(
            new CreateLeadRequest(
                "Suresh Kumar",
                "9876500004",
                null,
                null,
                null,
                "referral",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null /* defaults to creator */),
            creatorUserId);

    AssignLeadResponse resp =
        leadService.assignLead(
            created.id(),
            new AssignLeadRequest(assigneeUserId, "Rebalance pipeline"),
            creatorUserId);

    assertThat(resp.leadId()).isEqualTo(created.id());
    assertThat(resp.previousAssignee()).isEqualTo(creatorUserId);
    assertThat(resp.newAssignee()).isEqualTo(assigneeUserId);
    assertThat(resp.assignedAt()).isNotNull();

    Lead reloaded = leadRepository.findByIdAndTenantId(created.id(), TENANT_ID).orElseThrow();
    assertThat(reloaded.getAssignedToUserId()).isEqualTo(assigneeUserId);
    assertThat(reloaded.getAssignedByUserId()).isEqualTo(creatorUserId);
    assertThat(reloaded.getAssignedAt()).isNotNull();

    List<LeadAssignmentHistory> history =
        assignmentHistoryRepository.findByLeadIdAndTenantIdOrderByCreatedAtDesc(
            created.id(), TENANT_ID);
    assertThat(history).isNotEmpty();
    LeadAssignmentHistory latest = history.getFirst();
    assertThat(latest.getFromUserId()).isEqualTo(creatorUserId);
    assertThat(latest.getToUserId()).isEqualTo(assigneeUserId);
    assertThat(latest.getAssignedBy()).isEqualTo(creatorUserId);
    assertThat(latest.getReason()).isEqualTo("Rebalance pipeline");
  }

  // =========================================================
  // Phone normalization — internal helper exposed via createLead
  // covers all the formats the form / webhook intake hands us.
  // =========================================================
  @Test
  @Order(6)
  void phoneNormalizationHandlesCommonFormats() {
    record Case(String input, String expected) {}
    // Leading-0 input form deliberately omitted — see the comment in
    // checkDuplicateMatchesAcrossPhoneFormats above.
    List<Case> cases =
        List.of(
            new Case("9876500010", "+919876500010"), // bare 10-digit
            new Case("+919876500011", "+919876500011"), // already E.164
            new Case("919876500012", "+919876500012"), // 12-digit, no plus
            new Case("98765-00014", "+919876500014"), // dashes stripped
            new Case(" 98765 00015 ", "+919876500015") // whitespace stripped
            );

    int suffix = 0;
    for (Case c : cases) {
      LeadResponse resp =
          leadService.createLead(
              new CreateLeadRequest(
                  "Norm Test " + suffix++,
                  c.input(),
                  null,
                  null,
                  null,
                  "test",
                  null,
                  null,
                  null,
                  null,
                  null,
                  null,
                  null,
                  null,
                  null,
                  null,
                  null),
              creatorUserId);
      Lead saved = leadRepository.findByIdAndTenantId(resp.id(), TENANT_ID).orElseThrow();
      assertThat(saved.getPhone())
          .as("normalization for input <%s>", c.input())
          .isEqualTo(c.expected());
    }
  }
}
