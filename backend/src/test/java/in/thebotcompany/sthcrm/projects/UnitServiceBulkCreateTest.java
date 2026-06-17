package in.thebotcompany.sthcrm.projects;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.projects.dto.BulkCreateUnitsRequest;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitStatusHistory;
import in.thebotcompany.sthcrm.projects.entity.UnitType;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitStatusHistoryRepository;
import in.thebotcompany.sthcrm.projects.service.UnitService;
import java.util.List;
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
 * Regression coverage for {@link UnitService#bulkCreate}.
 *
 * <p>The triggering bug (hotfix ee60aea): the loop built a UnitStatusHistory row referencing
 * unit.getId() right after a plain save(), but JPA defers the insert until commit, so the
 * generated UUID was still null and Postgres rejected the history insert on the NOT NULL
 * constraint. The fix swapped save() → saveAndFlush(). These tests lock that behavior in.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class UnitServiceBulkCreateTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  // Outside the V22/V25/Auth/Lead/Visit/Task/Commission test phone ranges.
  static final String ACTOR_PHONE = "+919999999941";

  @Autowired private UnitService unitService;
  @Autowired private ProjectRepository projectRepository;
  @Autowired private UnitRepository unitRepository;
  @Autowired private UnitStatusHistoryRepository statusHistoryRepository;
  @Autowired private UserRepository userRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  // Seeded once per class — needs to be a real user so the FK on
  // unit_status_history.changed_by passes when bulkCreate writes its
  // "Seeded via bulk-create" history rows.
  static UUID currentUserId;

  @BeforeAll
  static void seedActor(
      @Autowired UserRepository userRepository, @Autowired PasswordEncoder passwordEncoder) {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      currentUserId =
          userRepository
              .findByPhoneAndTenantId(ACTOR_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("unit-bulk-actor@sth.in");
                    u.setPhone(ACTOR_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Actor@1234"));
                    u.setFullName("Unit Bulk Actor");
                    u.setRole(UserRole.SALES_HEAD);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();
    } finally {
      TenantContextHolder.clear();
    }
  }

  /** A project per test method, so each test owns an isolated unit_number namespace. */
  private UUID projectId;
  private String prefix;

  @BeforeEach
  void setUp() {
    TenantContextHolder.setTenantId(TENANT_ID);
    Project project = new Project();
    project.setTenantId(TENANT_ID);
    project.setName("Bulk Create Test Project");
    // Project.code has a unique-per-tenant constraint; randomize so concurrent test methods
    // don't collide on the seed (V22) admin project either.
    project.setCode("TESTPROJ-" + UUID.randomUUID().toString().substring(0, 8));
    project.setStatus(ProjectStatus.planning);
    project = projectRepository.save(project);
    projectId = project.getId();
    prefix = "T-";
  }

  @AfterEach
  void tearDown() {
    TenantContextHolder.clear();
  }

  // =========================================================
  // Test 1: bulkCreate writes both unit AND history rows
  // (the ee60aea regression — history insert needs a non-null
  // unit id, which only saveAndFlush() guarantees)
  // =========================================================
  @Test
  @Order(1)
  void bulkCreatePersistsUnitsAndInitialHistoryRows() {
    BulkCreateUnitsRequest req =
        new BulkCreateUnitsRequest(
            5, // count
            prefix,
            1, // startNumber
            UnitType._2BHK,
            5_000_000L, // defaultBasePrice (₹50L in paise-style long)
            null, // towerId
            10 // layoutCols
            );

    UnitService.BulkCreateResult result = unitService.bulkCreate(projectId, req, currentUserId);

    assertThat(result.created()).isEqualTo(5);
    assertThat(result.skipped()).isEqualTo(0);
    assertThat(result.layoutCols()).isEqualTo(10);

    List<String> unitNumbers = unitRepository.findUnitNumbersByProject(projectId, TENANT_ID);
    assertThat(unitNumbers).containsExactlyInAnyOrder("T-1", "T-2", "T-3", "T-4", "T-5");

    // Every unit row must have a non-null id and a matching history row.
    // (Before the fix, the history insert blew up on NOT NULL unit_id and the
    // whole batch rolled back — we'd see 0 units here.)
    List<Unit> units = unitRepository.findAll();
    List<Unit> projectUnits = units.stream().filter(u -> projectId.equals(u.getProjectId())).toList();
    assertThat(projectUnits).hasSize(5);
    assertThat(projectUnits)
        .allSatisfy(
            u -> {
              assertThat(u.getId()).isNotNull();
              assertThat(u.getTenantId()).isEqualTo(TENANT_ID);
              assertThat(u.getStatus()).isEqualTo(UnitStatus.available);
              assertThat(u.getType()).isEqualTo(UnitType._2BHK);
              assertThat(u.getBasePrice()).isEqualTo(5_000_000L);
              assertThat(u.getCurrentPrice()).isEqualTo(5_000_000L);

              List<UnitStatusHistory> hist =
                  statusHistoryRepository.findByUnitIdOrderByChangedAtDesc(u.getId());
              assertThat(hist).hasSize(1);
              UnitStatusHistory h = hist.getFirst();
              assertThat(h.getUnitId()).isEqualTo(u.getId());
              assertThat(h.getTenantId()).isEqualTo(TENANT_ID);
              assertThat(h.getFromStatus()).isEqualTo("available");
              assertThat(h.getToStatus()).isEqualTo("available");
              assertThat(h.getChangedBy()).isEqualTo(currentUserId);
              assertThat(h.getReason()).isEqualTo("Seeded via bulk-create");
            });
  }

  // =========================================================
  // Test 2: re-running with the same prefix + start is a no-op
  // (the unique (tenant_id, project_id, unit_number) index from
  // V46 backs this; the service skips numbers that already exist)
  // =========================================================
  @Test
  @Order(2)
  void bulkCreateIsIdempotentOnReRun() {
    BulkCreateUnitsRequest req =
        new BulkCreateUnitsRequest(5, prefix, 1, UnitType._2BHK, null, null, 10);

    UnitService.BulkCreateResult first = unitService.bulkCreate(projectId, req, currentUserId);
    assertThat(first.created()).isEqualTo(5);

    UnitService.BulkCreateResult second = unitService.bulkCreate(projectId, req, currentUserId);
    assertThat(second.created()).isEqualTo(0);
    assertThat(second.skipped()).isEqualTo(5);

    // Total unit count for the project is still 5 — no duplicates leaked through.
    List<String> unitNumbers = unitRepository.findUnitNumbersByProject(projectId, TENANT_ID);
    assertThat(unitNumbers).hasSize(5);
  }

  // =========================================================
  // Test 3: partial overlap — start at 3 when 1..5 already exist
  // creates only 6, 7 and skips 3, 4, 5.
  // =========================================================
  @Test
  @Order(3)
  void bulkCreateSkipsExistingAndAppendsNew() {
    unitService.bulkCreate(
        projectId,
        new BulkCreateUnitsRequest(5, prefix, 1, UnitType._2BHK, null, null, 10),
        currentUserId);

    UnitService.BulkCreateResult overlap =
        unitService.bulkCreate(
            projectId,
            new BulkCreateUnitsRequest(5, prefix, 3, UnitType._2BHK, null, null, 10),
            currentUserId);

    // start=3, count=5 → would create 3,4,5,6,7; 3,4,5 exist → only 6,7 are new.
    assertThat(overlap.created()).isEqualTo(2);
    assertThat(overlap.skipped()).isEqualTo(3);

    List<String> unitNumbers = unitRepository.findUnitNumbersByProject(projectId, TENANT_ID);
    assertThat(unitNumbers).containsExactlyInAnyOrder("T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7");
  }

  // =========================================================
  // Test 4: layoutCols change is persisted to the project so the
  // inventory map renders the right grid across page loads.
  // =========================================================
  @Test
  @Order(4)
  void bulkCreateUpdatesProjectLayoutCols() {
    BulkCreateUnitsRequest req =
        new BulkCreateUnitsRequest(2, prefix, 1, UnitType._2BHK, null, null, 12);

    UnitService.BulkCreateResult result = unitService.bulkCreate(projectId, req, currentUserId);
    assertThat(result.layoutCols()).isEqualTo(12);

    Project reloaded = projectRepository.findById(projectId).orElseThrow();
    assertThat(reloaded.getLayoutCols()).isEqualTo(12);
  }

  // =========================================================
  // Test 5: a null defaultBasePrice leaves both base + current
  // null on the created units (don't force a fake price in).
  // =========================================================
  @Test
  @Order(5)
  void bulkCreateLeavesPricesNullWhenDefaultNotProvided() {
    BulkCreateUnitsRequest req =
        new BulkCreateUnitsRequest(1, prefix, 1, UnitType.PLOT, null, null, 10);

    unitService.bulkCreate(projectId, req, currentUserId);

    Unit created =
        unitRepository.findAll().stream()
            .filter(u -> projectId.equals(u.getProjectId()))
            .findFirst()
            .orElseThrow();
    assertThat(created.getBasePrice()).isNull();
    assertThat(created.getCurrentPrice()).isNull();
    assertThat(created.getType()).isEqualTo(UnitType.PLOT);
  }
}
