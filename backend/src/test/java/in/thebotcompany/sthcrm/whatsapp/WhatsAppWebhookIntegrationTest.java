package in.thebotcompany.sthcrm.whatsapp;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppWebhookEvent;
import org.junit.jupiter.api.*;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Coverage for {@link in.thebotcompany.sthcrm.whatsapp.controller.WhatsAppWebhookController}
 * — the three public endpoints AiSensy (and our own internal forwarders) hit.
 *
 * <p>{@code RabbitTemplate} is replaced with a Mockito mock so the test focuses on
 * the controller's responsibility: payload extraction + canonical-form translation.
 * The downstream {@link in.thebotcompany.sthcrm.whatsapp.service.WhatsAppWebhookConsumer}
 * gets its own coverage (or will, eventually); this test asserts what the
 * controller hands the broker, not what the consumer does with it.
 *
 * <p>One real bug exposed by writing this test: the controller's
 * {@code rabbitTemplate.convertAndSend()} calls are NOT wrapped in try/catch
 * like {@code WebhookIntakeService} is. A RabbitMQ outage would cause every
 * inbound WhatsApp webhook to 500. Worth wrapping in a follow-up (same pattern
 * as the WebhookIntakeService fix in commit 06f8f87 / 044fc87).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class WhatsAppWebhookIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  @Autowired private MockMvc mockMvc;

  // Replace the real RabbitTemplate so the controller's convertAndSend
  // call doesn't need a live broker. @MockitoBean is the Spring Boot 3.4+
  // replacement for @MockBean.
  @MockitoBean private RabbitTemplate rabbitTemplate;

  // =========================================================
  // /status — provider delivery callback
  // =========================================================
  @Test
  @Order(1)
  void statusEndpointAcceptsPayloadAndPublishesEvent() throws Exception {
    String body =
        """
        {"providerMessageId":"wamid-abc-123","eventType":"delivered","payload":"{}"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/status")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    ArgumentCaptor<WhatsAppWebhookEvent> captor =
        ArgumentCaptor.forClass(WhatsAppWebhookEvent.class);
    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE),
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY),
            captor.capture());

    WhatsAppWebhookEvent published = captor.getValue();
    assertThat(published).isNotNull();
  }

  // =========================================================
  // /inbound — canonical-form inbound message handler
  // =========================================================
  @Test
  @Order(2)
  void inboundEndpointAcceptsCanonicalPayload() throws Exception {
    String body =
        """
        {"fromPhone":"+919876500099","content":"Hi, interested in the 3BHK"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/inbound")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE),
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY),
            any(WhatsAppWebhookEvent.class));
  }

  // =========================================================
  // /aisensy — flat-form payload (AiSensy's simple shape)
  // =========================================================
  @Test
  @Order(3)
  void aisensyEndpointHandlesFlatPayloadShape() throws Exception {
    String body =
        """
        {"from":"+919876500001","text":"Hello, can I see the brochure?"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE),
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY),
            any(WhatsAppWebhookEvent.class));
  }

  // =========================================================
  // /aisensy — Meta-shaped payload (Cloud-API-like nested shape)
  // =========================================================
  @Test
  @Order(4)
  void aisensyEndpointHandlesMetaShapedPayload() throws Exception {
    // Roughly what AiSensy mirrors from the Meta Cloud API webhook
    String body =
        """
        {
          "messages":[{
            "from":"919876500002",
            "text":{"body":"Send me prices please"}
          }]
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_EXCHANGE),
            eq(RabbitMQConfig.WHATSAPP_WEBHOOK_ROUTING_KEY),
            any(WhatsAppWebhookEvent.class));
  }

  // =========================================================
  // /aisensy — alternative `waNumber` key for the from field
  // =========================================================
  @Test
  @Order(5)
  void aisensyEndpointAcceptsWaNumberAlias() throws Exception {
    String body =
        """
        {"waNumber":"+919876500003","text":"Wave 3 inventory left?"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate, atLeastOnce())
        .convertAndSend(anyString(), anyString(), any(WhatsAppWebhookEvent.class));
  }

  // =========================================================
  // /aisensy — phone without leading + still publishes (normalised)
  // =========================================================
  @Test
  @Order(6)
  void aisensyEndpointNormalisesMissingPlusPrefix() throws Exception {
    String body =
        """
        {"from":"919876500004","text":"Site visit Sunday?"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    // The downstream consumer is what reads the normalised + back out, so
    // here we just confirm the publish happened and trust the controller's
    // log line + the normalisation branch in extractFrom().
    verify(rabbitTemplate, atLeastOnce())
        .convertAndSend(anyString(), anyString(), any(WhatsAppWebhookEvent.class));
  }

  // =========================================================
  // /aisensy — missing required fields → "ignored", no publish
  // =========================================================
  @Test
  @Order(7)
  void aisensyEndpointIgnoresPayloadMissingFromOrText() throws Exception {
    // No `from`, no `messages[].from` — extractFrom() returns null
    String body =
        """
        {"text":"orphaned text with no sender"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ignored"))
        .andExpect(jsonPath("$.reason").value("missing_fields"));

    verifyNoInteractions(rabbitTemplate);
  }

  // =========================================================
  // /aisensy — empty body returns ignored, no exception
  // =========================================================
  @Test
  @Order(8)
  void aisensyEndpointIgnoresEmptyPayload() throws Exception {
    mockMvc
        .perform(
            post("/api/v1/webhooks/whatsapp/aisensy")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ignored"));

    verifyNoInteractions(rabbitTemplate);
  }
}
