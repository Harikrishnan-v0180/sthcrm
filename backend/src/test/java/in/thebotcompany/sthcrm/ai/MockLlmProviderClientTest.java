package in.thebotcompany.sthcrm.ai;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import in.thebotcompany.sthcrm.ai.analysis.entity.LlmProvider;
import in.thebotcompany.sthcrm.ai.analysis.service.MockLlmProviderClient;
import org.junit.jupiter.api.*;

/**
 * Lightweight coverage for {@link MockLlmProviderClient} — the LLM impl that runs in dev /
 * staging / CI (anywhere {@code app.ai.llm.provider != anthropic}).
 *
 * <p>The mock's contract is a stability concern: downstream services like
 * {@code AnalysisConsumer} parse the {@code qualityBreakdownJson} string and consume the
 * {@code keyQuestions} / {@code agreedNextSteps} lists. If a refactor accidentally changes
 * the shape, every test that runs against the mock provider would silently start computing
 * different scores. These assertions lock that contract.
 *
 * <p>The full-flow Anthropic provider tests (real HTTP call + tool-use loop in
 * {@code MentorService}) are deliberately NOT covered here — they need either a WireMock
 * mock server or a refactor to inject {@link java.net.http.HttpClient}. Both overshoot a
 * "no ack needed" change. Tracked as a follow-up.
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class MockLlmProviderClientTest {

  private final MockLlmProviderClient client = new MockLlmProviderClient();

  @Test
  @Order(1)
  void getProviderReportsMockEnum() {
    assertThat(client.getProvider()).isEqualTo(LlmProvider.mock);
  }

  @Test
  @Order(2)
  void analyzeTranscriptReturnsAllFieldsPopulated() {
    LlmAnalysisResult r = client.analyzeTranscript("dummy transcript", "en");

    assertThat(r).isNotNull();
    assertThat(r.summaryText()).isNotBlank();
    assertThat(r.customerIntent()).isEqualTo(CustomerIntent.buying);
    assertThat(r.keyQuestions()).isNotEmpty();
    assertThat(r.keyObjections()).isNotEmpty();
    assertThat(r.agreedNextSteps()).isNotEmpty();
    assertThat(r.suggestedDisposition()).isEqualTo("connected");
    assertThat(r.suggestedNextAction()).isNotBlank();
    assertThat(r.model()).isEqualTo("mock-claude-haiku");
    assertThat(r.costPaise()).isEqualTo(25);
  }

  @Test
  @Order(3)
  void qualityScoreIsWithin1To100() {
    // The downstream AnalysisConsumer denormalises this into a 1-5 rating and
    // a >70 threshold for "good call" — must be in the 1-100 band.
    LlmAnalysisResult r = client.analyzeTranscript("dummy", "en");
    assertThat(r.qualityScore()).isBetween(1, 100);
  }

  @Test
  @Order(4)
  void qualityBreakdownJsonIsParseableAndContainsExpectedRubric() throws Exception {
    LlmAnalysisResult r = client.analyzeTranscript("dummy", "en");

    // Downstream: AnalysisConsumer parses this string and the frontend renders
    // a radar chart per axis. The 8 axes (greeting, needs_discovery, etc.)
    // are referenced by the chart UI and the AI mentor's "how was this call"
    // tool. Locking the keys here would catch a refactor that breaks either.
    JsonNode node = new ObjectMapper().readTree(r.qualityBreakdownJson());
    assertThat(node.fieldNames())
        .toIterable()
        .containsExactlyInAnyOrder(
            "greeting",
            "needs_discovery",
            "product_knowledge",
            "objection_handling",
            "closing_technique",
            "professionalism",
            "follow_up_commitment",
            "active_listening");
    // Every axis is also 1-10 (frontend bar charts assume this band)
    node.fieldNames()
        .forEachRemaining(
            field -> assertThat(node.get(field).asInt()).isBetween(1, 10));
  }

  @Test
  @Order(5)
  void mockIsDeterministicAcrossInvocations() {
    // The deterministic shape is what tests rely on — the mock's content
    // doesn't depend on the transcript text or language. If someone makes
    // the mock smart enough to vary its output, downstream test seeds will
    // start flaking; this assertion forces them to update both at once.
    LlmAnalysisResult r1 = client.analyzeTranscript("transcript one", "en");
    LlmAnalysisResult r2 = client.analyzeTranscript("a totally different one", "hi");
    assertThat(r1.summaryText()).isEqualTo(r2.summaryText());
    assertThat(r1.customerIntent()).isEqualTo(r2.customerIntent());
    assertThat(r1.qualityScore()).isEqualTo(r2.qualityScore());
    assertThat(r1.model()).isEqualTo(r2.model());
  }
}
