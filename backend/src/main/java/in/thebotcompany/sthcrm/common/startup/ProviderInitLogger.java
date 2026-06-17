package in.thebotcompany.sthcrm.common.startup;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Startup banner listing every {@code *_PROVIDER} value so ops sees at a
 * glance which channels are real and which are still on the safe mock.
 * Loud is good — a silent misconfig (e.g. EMAIL_PROVIDER stuck on mock
 * in prod) used to be invisible.
 */
@Component
public class ProviderInitLogger {

  private static final Logger log = LoggerFactory.getLogger(ProviderInitLogger.class);

  @Value("${app.telephony.provider:mock}")
  private String telephonyProvider;

  @Value("${app.whatsapp.provider:mock}")
  private String whatsappProvider;

  @Value("${app.email.provider:mock}")
  private String emailProvider;

  @Value("${app.ai.llm.provider:mock}")
  private String llmProvider;

  @Value("${app.ai.stt.provider:mock}")
  private String sttProvider;

  @Value("${app.ai.embedding.provider:mock}")
  private String embeddingProvider;

  @Value("${app.aws.s3.enabled:false}")
  private boolean s3Enabled;

  @PostConstruct
  public void logProviders() {
    log.info("┌── STH-CRM provider matrix ─────────────────");
    log.info("│  TELEPHONY  : {}{}", telephonyProvider, banner(telephonyProvider));
    log.info("│  WHATSAPP   : {}{}", whatsappProvider, banner(whatsappProvider));
    log.info("│  EMAIL      : {}{}", emailProvider, banner(emailProvider));
    log.info("│  AI LLM     : {}{}", llmProvider, banner(llmProvider));
    log.info("│  AI STT     : {}{}", sttProvider, banner(sttProvider));
    log.info("│  AI EMBED   : {}{}", embeddingProvider, banner(embeddingProvider));
    log.info("│  AWS S3     : {}{}", s3Enabled ? "enabled" : "disabled",
        s3Enabled ? "" : "  ⚠ kb indexing will use placeholder content");
    log.info("└────────────────────────────────────────────");
  }

  private String banner(String provider) {
    return "mock".equalsIgnoreCase(provider) ? "  ⚠ MOCK — no real traffic" : "";
  }
}
