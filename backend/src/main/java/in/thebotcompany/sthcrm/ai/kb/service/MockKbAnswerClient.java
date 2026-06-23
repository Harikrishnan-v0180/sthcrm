package in.thebotcompany.sthcrm.ai.kb.service;

import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult;
import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult.SourceCitation;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/** Registers as the KB answer fallback for any LLM provider value that isn't "anthropic". */
@Component
@ConditionalOnExpression("!'anthropic'.equals('${app.ai.llm.provider:mock}')")
public class MockKbAnswerClient implements KbAnswerClient {

  private static final Logger log = LoggerFactory.getLogger(MockKbAnswerClient.class);

  @Override
  public KbAnswerResult generateAnswer(String query, List<ContextChunk> contextChunks) {
    try {
      Thread.sleep(500 + ThreadLocalRandom.current().nextInt(500));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }

    log.info("Mock KB answer for query '{}' with {} context chunks", query, contextChunks.size());

    StringBuilder answer = new StringBuilder();
    answer.append("Based on the project documentation, here is what I found regarding your query:\n\n");
    answer.append("The project offers premium residential apartments with modern amenities ");
    answer.append("including a clubhouse, swimming pool, landscaped gardens, and 24/7 security. ");
    answer.append("Units range from 2BHK (1,150 sq ft) to 3BHK (1,650 sq ft) with prices ");
    answer.append("starting at ₹45 Lakhs. The project is RERA registered and expected to be ");
    answer.append("completed by December 2027.\n\n");
    answer.append("Key highlights:\n");
    answer.append("- East and north-facing units available\n");
    answer.append("- Vastu-compliant floor plans\n");
    answer.append("- Bank loan approvals from SBI, HDFC, ICICI\n");
    answer.append("- No pre-EMI scheme available for early bookings");

    List<SourceCitation> citations = new ArrayList<>();
    for (int i = 0; i < Math.min(contextChunks.size(), 3); i++) {
      ContextChunk chunk = contextChunks.get(i);
      String snippet =
          chunk.chunkText().length() > 150
              ? chunk.chunkText().substring(0, 150) + "..."
              : chunk.chunkText();
      citations.add(new SourceCitation(chunk.fileName(), chunk.pageNumber(), snippet));
    }

    return new KbAnswerResult(answer.toString(), citations);
  }
}
