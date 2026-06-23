package in.thebotcompany.sthcrm.ai.analysis.service;

import in.thebotcompany.sthcrm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import in.thebotcompany.sthcrm.ai.analysis.entity.LlmProvider;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/** Registers as the LLM provider fallback for any provider value that isn't "anthropic". */
@Component
@ConditionalOnExpression("!'anthropic'.equals('${app.ai.llm.provider:mock}')")
public class MockLlmProviderClient implements LlmProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockLlmProviderClient.class);

  private static final String MOCK_QUALITY_BREAKDOWN =
      """
      {"greeting":9,"needs_discovery":8,"product_knowledge":9,"objection_handling":7,\
      "closing_technique":8,"professionalism":9,"follow_up_commitment":9,"active_listening":8}""";

  @Override
  public LlmAnalysisResult analyzeTranscript(String transcriptText, String languageDetected) {
    try {
      Thread.sleep(1000 + ThreadLocalRandom.current().nextInt(1000));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }

    log.info("Mock LLM analysis for transcript ({} chars)", transcriptText.length());

    return new LlmAnalysisResult(
        "Customer enquired about 3BHK flats in Lotus Towers, Kompally. Budget constraint of"
            + " 60-65L discussed. Executive suggested 2.5BHK east-facing options in the 62-68L"
            + " range on 5th/7th floors. Customer expressed concern about possession timeline;"
            + " executive addressed with RERA registration and Dec 2027 commitment. Site visit"
            + " scheduled for Saturday 10 AM with pickup from Kukatpally. Executive to send"
            + " brochure and location via WhatsApp.",
        CustomerIntent.buying,
        List.of(
            "What is the possession timeline?",
            "Are east-facing units available?",
            "What options exist in the 60-65 lakh range?"),
        List.of("Budget constraint: 75L is above budget, looking at 60-65L"),
        List.of(
            "Site visit on Saturday 10 AM",
            "Pickup from Kukatpally",
            "Send brochure and location on WhatsApp"),
        "connected",
        "Send brochure via WhatsApp, confirm Saturday site visit with reminder on Friday",
        78,
        MOCK_QUALITY_BREAKDOWN,
        "mock-claude-haiku",
        25);
  }

  @Override
  public LlmProvider getProvider() {
    return LlmProvider.mock;
  }
}
