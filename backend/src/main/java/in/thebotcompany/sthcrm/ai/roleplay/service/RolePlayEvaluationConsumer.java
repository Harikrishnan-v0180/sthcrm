package in.thebotcompany.sthcrm.ai.roleplay.service;

import in.thebotcompany.sthcrm.ai.roleplay.dto.RolePlayEvaluationJob;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class RolePlayEvaluationConsumer {

  private static final Logger log = LoggerFactory.getLogger(RolePlayEvaluationConsumer.class);

  private final RolePlayEvaluationService evaluationService;

  public RolePlayEvaluationConsumer(RolePlayEvaluationService evaluationService) {
    this.evaluationService = evaluationService;
  }

  @RabbitListener(queues = RabbitMQConfig.ROLEPLAY_EVALUATION_QUEUE)
  public void processEvaluation(RolePlayEvaluationJob job) {
    log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=CONSUMER_START promptVersion={}",
        job.sessionId(), job.eventId(), job.promptVersion());
    try {
      if (job.tenantId() != null) {
        TenantContextHolder.setTenantId(job.tenantId());
      }
      evaluationService.evaluate(job.sessionId(), job.tenantId());
      log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=CONSUMER_COMPLETE", job.sessionId(), job.eventId());
    } catch (Exception e) {
      log.error("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=CONSUMER_ERROR: {}",
          job.sessionId(), job.eventId(), e.getMessage(), e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
