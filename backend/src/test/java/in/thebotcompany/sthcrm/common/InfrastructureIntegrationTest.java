package in.thebotcompany.sthcrm.common;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.sthcrm.common.audit.AuditLog;
import in.thebotcompany.sthcrm.common.audit.AuditLogRepository;
import in.thebotcompany.sthcrm.common.entity.TestItem;
import in.thebotcompany.sthcrm.common.repository.TestItemRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class InfrastructureIntegrationTest {

  // pgvector/pg16 — plain postgres:16 lacks the `vector` extension that
  // V18__knowledge_base.sql installs, so Flyway fails before any test runs.
  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_1 = UUID.fromString("00000000-0000-0000-0000-000000000001");
  static final UUID TENANT_2 = UUID.fromString("00000000-0000-0000-0000-000000000002");

  @Autowired private TestItemRepository testItemRepository;
  @Autowired private AuditLogRepository auditLogRepository;

  @BeforeEach
  void setUp() {
    TenantContextHolder.setTenantId(TENANT_1);
  }

  @AfterEach
  void tearDown() {
    TenantContextHolder.clear();
  }

  // =========================================================
  // Test 1: Saving an entity writes to audit_log
  // =========================================================
  @Test
  @Order(1)
  void savingEntityWritesToAuditLog() {
    TestItem item = new TestItem("Test Lead", "A test item for audit verification");
    TestItem saved = testItemRepository.save(item);

    assertThat(saved.getId()).isNotNull();
    assertThat(saved.getCreatedAt()).isNotNull();
    assertThat(saved.getUpdatedAt()).isNotNull();
    assertThat(saved.getTenantId()).isEqualTo(TENANT_1);

    // Verify audit log was written
    List<AuditLog> auditLogs =
        auditLogRepository.findByEntityTypeAndEntityIdOrderByTimestampDesc(
            "TestItem", saved.getId());

    assertThat(auditLogs).isNotEmpty();

    AuditLog createLog = auditLogs.getFirst();
    assertThat(createLog.getAction()).isEqualTo("CREATE");
    assertThat(createLog.getEntityType()).isEqualTo("TestItem");
    assertThat(createLog.getEntityId()).isEqualTo(saved.getId());
    assertThat(createLog.getTenantId()).isEqualTo(TENANT_1);
    assertThat(createLog.getAfterJson()).isNotNull();
    assertThat(createLog.getAfterJson()).contains("Test Lead");
    assertThat(createLog.getTimestamp()).isNotNull();
  }

  // =========================================================
  // Test 2: Soft-delete sets deleted_at and filters from default queries
  // =========================================================
  @Test
  @Order(2)
  void softDeleteSetsDeletedAtAndFiltersFromQueries() {
    TestItem item = new TestItem("Deletable Item", "Will be soft-deleted");
    TestItem saved = testItemRepository.save(item);
    UUID savedId = saved.getId();

    // Verify it's findable before soft-delete
    List<TestItem> activeItems = testItemRepository.findAllByTenantId(TENANT_1);
    assertThat(activeItems).anyMatch(i -> i.getId().equals(savedId));

    // Soft-delete it
    saved.softDelete();
    testItemRepository.save(saved);

    // Verify deleted_at is set
    Optional<TestItem> raw = testItemRepository.findById(savedId);
    assertThat(raw).isPresent();
    assertThat(raw.get().getDeletedAt()).isNotNull();

    // Verify it's filtered from active queries
    Optional<TestItem> active = testItemRepository.findActiveById(savedId);
    assertThat(active).isEmpty();

    // Verify it shows in deleted queries
    List<TestItem> deleted = testItemRepository.findAllDeleted();
    assertThat(deleted).anyMatch(i -> i.getId().equals(savedId));
  }

  // =========================================================
  // Test 3: TenantContextHolder filters queries by tenant
  // =========================================================
  @Test
  @Order(3)
  void tenantContextFiltersByTenant() {
    // Create item for tenant 1
    TenantContextHolder.setTenantId(TENANT_1);
    TestItem tenant1Item = new TestItem("Tenant1 Item", "Belongs to tenant 1");
    testItemRepository.save(tenant1Item);

    // Create a second tenant and item
    // First insert tenant 2 manually via the test item
    TenantContextHolder.setTenantId(TENANT_2);
    TestItem tenant2Item = new TestItem("Tenant2 Item", "Belongs to tenant 2");
    tenant2Item.setTenantId(TENANT_2);
    testItemRepository.save(tenant2Item);

    // Query for tenant 1's items
    List<TestItem> tenant1Items = testItemRepository.findAllByTenantId(TENANT_1);
    assertThat(tenant1Items)
        .allMatch(i -> i.getTenantId().equals(TENANT_1))
        .noneMatch(i -> i.getTenantId().equals(TENANT_2));

    // Query for tenant 2's items
    List<TestItem> tenant2Items = testItemRepository.findAllByTenantId(TENANT_2);
    assertThat(tenant2Items)
        .allMatch(i -> i.getTenantId().equals(TENANT_2))
        .noneMatch(i -> i.getTenantId().equals(TENANT_1));

    // Verify cross-tenant lookup fails
    Optional<TestItem> crossTenantLookup =
        testItemRepository.findByIdAndTenantId(tenant1Item.getId(), TENANT_2);
    assertThat(crossTenantLookup).isEmpty();

    // Verify same-tenant lookup succeeds
    Optional<TestItem> sameTenantLookup =
        testItemRepository.findByIdAndTenantId(tenant1Item.getId(), TENANT_1);
    assertThat(sameTenantLookup).isPresent();
  }
}
