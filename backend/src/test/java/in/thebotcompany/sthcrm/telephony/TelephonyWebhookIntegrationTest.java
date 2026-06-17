package in.thebotcompany.sthcrm.telephony;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.telephony.dto.TelephonyWebhookEvent;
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
 * Coverage for {@link in.thebotcompany.sthcrm.telephony.controller.TelephonyWebhookController}
 * — the two Exotel callback endpoints.
 *
 * <p>The controller accepts BOTH the Exotel-shaped payload (CapitalCase: {@code CallSid},
 * {@code Status}, {@code RecordingUrl}) AND a canonical-form payload (camelCase). The dual
 * shape is there because internal forwarders sometimes hit these endpoints with the
 * already-translated form. Tests exercise both branches.
 *
 * <p>Same MockitoBean-on-RabbitTemplate pattern as WhatsAppWebhookIntegrationTest —
 * the controller's responsibility is shape translation + publish, the consumer's job
 * is what to do with the event downstream.
 *
 * <p>Note: same gap as WhatsApp — the rabbitTemplate.convertAndSend() calls aren't
 * wrapped in try/catch. A broker outage would 500 every Exotel callback. Worth fixing
 * in the same follow-up as the WhatsApp controller.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class TelephonyWebhookIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  @Autowired private MockMvc mockMvc;

  @MockitoBean private RabbitTemplate rabbitTemplate;

  // =========================================================
  // /exotel/status — happy path with Exotel's CapitalCase shape
  // =========================================================
  @Test
  @Order(1)
  void statusWebhookAcceptsExotelShape() throws Exception {
    String body =
        """
        {"CallSid":"exotel-call-abc-123","Status":"completed","From":"+919876500001"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/telephony/exotel/status")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    ArgumentCaptor<TelephonyWebhookEvent> captor =
        ArgumentCaptor.forClass(TelephonyWebhookEvent.class);
    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.TELEPHONY_EXCHANGE),
            eq(RabbitMQConfig.TELEPHONY_ROUTING_KEY),
            captor.capture());

    TelephonyWebhookEvent published = captor.getValue();
    assertThat(published).isNotNull();
  }

  // =========================================================
  // /exotel/status — canonical camelCase shape also accepted
  // (internal forwarders that have already translated the payload)
  // =========================================================
  @Test
  @Order(2)
  void statusWebhookAcceptsCanonicalShape() throws Exception {
    String body =
        """
        {"providerCallId":"canonical-call-xyz-456","eventType":"in-progress"}
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/telephony/exotel/status")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.TELEPHONY_EXCHANGE),
            eq(RabbitMQConfig.TELEPHONY_ROUTING_KEY),
            any(TelephonyWebhookEvent.class));
  }

  // =========================================================
  // /exotel/status — even an empty body returns 200 + publishes
  // (Exotel sometimes pings with minimal payloads on retries; the
  // controller's getOrDefault() pattern means it never throws on
  // missing keys, and the downstream consumer is the one that
  // decides what to do with null ids — covered there).
  // =========================================================
  @Test
  @Order(3)
  void statusWebhookHandlesEmptyPayloadGracefully() throws Exception {
    mockMvc
        .perform(
            post("/api/v1/webhooks/telephony/exotel/status")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate, atLeastOnce())
        .convertAndSend(anyString(), anyString(), any(TelephonyWebhookEvent.class));
  }

  // =========================================================
  // /exotel/recording — Exotel-shape recording URL extraction
  // =========================================================
  @Test
  @Order(4)
  void recordingWebhookAcceptsExotelShape() throws Exception {
    String body =
        """
        {
          "CallSid":"exotel-call-abc-789",
          "RecordingUrl":"https://recordings.exotel.com/exotel-call-abc-789.mp3"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/telephony/exotel/recording")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate)
        .convertAndSend(
            eq(RabbitMQConfig.TELEPHONY_EXCHANGE),
            eq(RabbitMQConfig.TELEPHONY_ROUTING_KEY),
            any(TelephonyWebhookEvent.class));
  }

  // =========================================================
  // /exotel/recording — canonical-form recording URL also accepted
  // =========================================================
  @Test
  @Order(5)
  void recordingWebhookAcceptsCanonicalShape() throws Exception {
    String body =
        """
        {
          "providerCallId":"canonical-call-789",
          "recordingUrl":"https://s3.ap-south-1.amazonaws.com/sth-recordings/abc.mp3"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/webhooks/telephony/exotel/recording")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("accepted"));

    verify(rabbitTemplate, atLeastOnce())
        .convertAndSend(anyString(), anyString(), any(TelephonyWebhookEvent.class));
  }
}
