package in.thebotcompany.sthcrm.sources;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.sources.entity.AssigneeRule;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.entity.RawLeadIntake;
import in.thebotcompany.sthcrm.sources.entity.SourceType;
import in.thebotcompany.sthcrm.sources.repo.LeadSourceRepository;
import in.thebotcompany.sthcrm.sources.repo.RawLeadIntakeRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * End-to-end coverage for the public lead-intake webhook
 * (POST /api/v1/webhooks/leads/{sourceToken}).
 *
 * <p>This is the entry point third-party portals (99acres, MagicBricks, Meta lead
 * ads, etc.) hit to drop a lead into the CRM. It's unauthenticated (no JWT) and
 * crosses tenants by design — the {@code @SystemBoundary} annotation flips RLS
 * bypass on so the controller can resolve the source row before tenant context
 * is established from the source's tenantId.
 *
 * <p>The AMQP publish (RabbitMQ LEAD_INTAKE_EXCHANGE) is fire-and-forget inside
 * a try/catch upstream, so the absence of RabbitMQ in the test environment does
 * not affect these assertions — the intake row + HTTP response are what matters.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class WebhookIntakeIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;
  @Autowired private LeadSourceRepository sourceRepository;
  @Autowired private RawLeadIntakeRepository intakeRepository;

  private UUID activeSourceToken;
  private UUID inactiveSourceToken;
  private UUID activeSourceId;

  @BeforeEach
  void seedSources() {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      LeadSource active = new LeadSource();
      active.setTenantId(TENANT_ID);
      active.setName("99acres webhook " + UUID.randomUUID().toString().substring(0, 6));
      active.setType(SourceType.portal);
      active.setActive(true);
      active.setDefaultAssigneeRule(AssigneeRule.round_robin);
      active = sourceRepository.save(active);
      activeSourceId = active.getId();
      activeSourceToken = active.getWebhookToken();

      LeadSource inactive = new LeadSource();
      inactive.setTenantId(TENANT_ID);
      inactive.setName("Inactive portal " + UUID.randomUUID().toString().substring(0, 6));
      inactive.setType(SourceType.portal);
      inactive.setActive(false);
      inactive.setDefaultAssigneeRule(AssigneeRule.round_robin);
      inactive = sourceRepository.save(inactive);
      inactiveSourceToken = inactive.getWebhookToken();
    } finally {
      TenantContextHolder.clear();
    }
  }

  // =========================================================
  // Happy path — active source, well-formed JSON payload
  // =========================================================
  @Test
  @Order(1)
  void validTokenAcceptsPayloadAndPersistsIntake() throws Exception {
    String payload =
        """
        {"name":"Anil Iyer","phone":"+919876500001","budgetMin":4500000,"projectInterest":"TIRUMALA-ONE"}
        """;

    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/webhooks/leads/" + activeSourceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("accepted"))
            .andExpect(jsonPath("$.intakeId").isNotEmpty())
            .andReturn();

    JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
    UUID intakeId = UUID.fromString(body.get("intakeId").asText());

    // Verify the row landed — we want the raw payload preserved verbatim
    // because downstream parsing happens async in WebhookIntakeConsumer.
    RawLeadIntake saved = intakeRepository.findById(intakeId).orElseThrow();
    assertThat(saved.getSourceId()).isEqualTo(activeSourceId);
    assertThat(saved.getRawPayloadJson()).contains("Anil Iyer");
    assertThat(saved.getRawPayloadJson()).contains("+919876500001");
    assertThat(saved.isProcessed()).isFalse();
    assertThat(saved.getLeadId()).isNull();
    assertThat(saved.getErrorMessage()).isNull();
    assertThat(saved.getCreatedAt()).isNotNull();
  }

  // =========================================================
  // Unknown token — 4xx and no intake row written
  // =========================================================
  @Test
  @Order(2)
  void unknownTokenIsRejected() throws Exception {
    long countBefore = intakeRepository.count();

    mockMvc
        .perform(
            post("/api/v1/webhooks/leads/" + UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"hello\":\"world\"}"))
        .andExpect(status().is4xxClientError())
        .andExpect(jsonPath("$.detail").value("Source not found or inactive"));

    assertThat(intakeRepository.count()).isEqualTo(countBefore);
  }

  // =========================================================
  // Inactive source — same rejection so we don't even bank
  // the intake row (otherwise the consumer would later parse it
  // and the lead would arrive after the source was paused).
  // =========================================================
  @Test
  @Order(3)
  void inactiveSourceIsRejected() throws Exception {
    long countBefore = intakeRepository.count();

    mockMvc
        .perform(
            post("/api/v1/webhooks/leads/" + inactiveSourceToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Should not land\"}"))
        .andExpect(status().is4xxClientError())
        .andExpect(jsonPath("$.detail").value("Source not found or inactive"));

    assertThat(intakeRepository.count()).isEqualTo(countBefore);
  }

  // =========================================================
  // Same token, two payloads — two distinct intake rows
  // (no implicit dedup at the intake layer; that's the
  // consumer's job to apply phone-hash matching).
  // =========================================================
  @Test
  @Order(4)
  void repeatedWebhooksProduceDistinctIntakeRows() throws Exception {
    String firstPayload = "{\"name\":\"Lead A\",\"phone\":\"+919876500010\"}";
    String secondPayload = "{\"name\":\"Lead B\",\"phone\":\"+919876500011\"}";

    UUID firstId = postAndExtractId(firstPayload);
    UUID secondId = postAndExtractId(secondPayload);

    assertThat(firstId).isNotEqualTo(secondId);

    List<RawLeadIntake> mine =
        intakeRepository.findAll().stream()
            .filter(i -> activeSourceId.equals(i.getSourceId()))
            .toList();
    // At least the two we just sent — earlier tests in the same class may have
    // contributed too, so don't assert hasSize(2) here.
    assertThat(mine).extracting(RawLeadIntake::getId).contains(firstId, secondId);
  }

  private UUID postAndExtractId(String payload) throws Exception {
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/webhooks/leads/" + activeSourceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
    return UUID.fromString(body.get("intakeId").asText());
  }
}
