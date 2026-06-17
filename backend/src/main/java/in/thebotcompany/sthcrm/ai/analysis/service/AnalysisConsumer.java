package in.thebotcompany.sthcrm.ai.analysis.service;

import in.thebotcompany.sthcrm.ai.dto.AnalysisEvent;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class AnalysisConsumer {

  private static final Logger log = LoggerFactory.getLogger(AnalysisConsumer.class);

  private final AnalysisService analysisService;

  public AnalysisConsumer(AnalysisService analysisService) {
    this.analysisService = analysisService;
  }

  @RabbitListener(queues = RabbitMQConfig.ANALYSIS_QUEUE)
  public void processAnalysis(AnalysisEvent event) {
    try {
      if (event.tenantId() != null) {
        TenantContextHolder.setTenantId(event.tenantId());
      }
      analysisService.processAnalysis(
          event.callLogId(), event.transcriptId(), event.tenantId());
    } catch (Exception e) {
      log.error(
          "Failed to process analysis for callLogId={}: {}",
          event.callLogId(),
          e.getMessage());
    } finally {
      TenantContextHolder.clear();
    }
  }
}
