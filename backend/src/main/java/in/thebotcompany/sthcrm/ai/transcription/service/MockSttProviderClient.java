package in.thebotcompany.sthcrm.ai.transcription.service;

import in.thebotcompany.sthcrm.ai.transcription.dto.SttResult;
import in.thebotcompany.sthcrm.ai.transcription.entity.SttProvider;
import java.math.BigDecimal;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/** Registers as the STT fallback for any provider value that isn't a real implementation. */
@Component
@ConditionalOnExpression(
    "!'deepgram'.equals('${app.ai.stt.provider:mock}') and !'whisper'.equals('${app.ai.stt.provider:mock}')")
public class MockSttProviderClient implements SttProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockSttProviderClient.class);

  private static final String MOCK_TRANSCRIPT =
      """
      [Executive]: Good morning, this is Rajesh from Sri Tirumala Housing. Am I speaking with Mr. Sharma?
      [Customer]: Yes, this is Sharma. I had enquired about the 3BHK flats in your new project.
      [Executive]: Yes sir, thank you for your interest. Our Lotus Towers project in Kompally has excellent 3BHK options starting at 75 lakhs.
      [Customer]: 75 lakhs is a bit above my budget. I was looking at something around 60-65 lakhs. Also, I need east-facing.
      [Executive]: I understand, sir. We do have some 2.5 BHK options in the 62-68 lakh range. And yes, we have east-facing units available on the 5th and 7th floors.
      [Customer]: That sounds interesting. What about the possession timeline? I've heard many builders delay.
      [Executive]: Very valid concern, sir. We have RERA registration and our track record shows on-time delivery. Possession is committed for December 2027.
      [Customer]: Okay. I'd like to visit the site this weekend. Is Saturday possible?
      [Executive]: Absolutely, sir. Saturday morning 10 AM works? I can arrange pickup from Kukatpally.
      [Customer]: That works. Please send me the location and brochure on WhatsApp.
      [Executive]: Sure sir, I'll send it right away. Looking forward to meeting you Saturday!
      """;

  private static final String MOCK_SPEAKER_SEGMENTS =
      """
      [
        {"speaker":"executive","start":0,"end":8,"text":"Good morning..."},
        {"speaker":"customer","start":9,"end":15,"text":"Yes, this is Sharma..."},
        {"speaker":"executive","start":16,"end":28,"text":"Yes sir..."},
        {"speaker":"customer","start":29,"end":42,"text":"75 lakhs is a bit..."},
        {"speaker":"executive","start":43,"end":58,"text":"I understand..."},
        {"speaker":"customer","start":59,"end":72,"text":"That sounds interesting..."},
        {"speaker":"executive","start":73,"end":88,"text":"Very valid concern..."},
        {"speaker":"customer","start":89,"end":98,"text":"Okay, I'd like to visit..."},
        {"speaker":"executive","start":99,"end":112,"text":"Absolutely sir..."},
        {"speaker":"customer","start":113,"end":120,"text":"That works..."},
        {"speaker":"executive","start":121,"end":130,"text":"Sure sir..."}
      ]
      """;

  @Override
  public SttResult transcribe(String recordingUrl, Integer durationSeconds) {
    try {
      Thread.sleep(2000 + ThreadLocalRandom.current().nextInt(1000));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }

    log.info("Mock STT transcription for recording: {}", recordingUrl);

    return new SttResult(
        MOCK_TRANSCRIPT,
        "en-hi",
        new BigDecimal("0.9250"),
        MOCK_SPEAKER_SEGMENTS,
        durationSeconds != null ? durationSeconds : 130,
        15);
  }

  @Override
  public SttProvider getProvider() {
    return SttProvider.mock;
  }
}
