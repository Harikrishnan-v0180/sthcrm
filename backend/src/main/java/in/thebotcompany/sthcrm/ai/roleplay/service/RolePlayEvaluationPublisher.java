package in.thebotcompany.sthcrm.ai.roleplay.service;

import in.thebotcompany.sthcrm.ai.roleplay.dto.RolePlayEvaluationJob;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;

@Component
public class RolePlayEvaluationPublisher {

  private static final Logger log = LoggerFactory.getLogger(RolePlayEvaluationPublisher.class);

  private final RabbitTemplate rabbitTemplate;
  private RolePlayEvaluationService evaluationService;

  @Value("${app.ai.roleplay.evaluation-mode:rabbitmq}")
  private String evaluationMode;

  public RolePlayEvaluationPublisher(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  @Autowired
  @Lazy
  public void setEvaluationService(RolePlayEvaluationService evaluationService) {
    this.evaluationService = evaluationService;
  }

  public void publish(RolePlayEvaluationJob job) {
    if ("synchronous".equalsIgnoreCase(evaluationMode)) {
      log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=SYNCHRONOUS_START", job.sessionId(), job.eventId());
      Thread.ofVirtual().name("rp-eval-" + job.sessionId()).start(() -> {
        try {
          Thread.sleep(2000); // brief delay to ensure transaction is fully committed
          TenantContextHolder.setTenantId(job.tenantId());
          evaluationService.evaluate(job.sessionId(), job.tenantId());
          log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=SYNCHRONOUS_COMPLETE", job.sessionId(), job.eventId());
        } catch (InterruptedException ie) {
          Thread.currentThread().interrupt();
        } catch (Exception ex) {
          log.error("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=SYNCHRONOUS_ERROR: {}",
              job.sessionId(), job.eventId(), ex.getMessage(), ex);
        } finally {
          TenantContextHolder.clear();
        }
      });
      return;
    }

    boolean sentToQueue = false;
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.ROLEPLAY_EVALUATION_EXCHANGE,
          RabbitMQConfig.ROLEPLAY_EVALUATION_ROUTING_KEY,
          job);
      log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=ENQUEUED", job.sessionId(), job.eventId());
      sentToQueue = true;
    } catch (Exception e) {
      log.warn("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=QUEUE_UNAVAILABLE — direct fallback: {}",
          job.sessionId(), job.eventId(), e.getMessage());
    }

    if (!sentToQueue) {
      Thread.ofVirtual().name("rp-eval-" + job.sessionId()).start(() -> {
        try {
          Thread.sleep(3000);
          TenantContextHolder.setTenantId(job.tenantId());
          log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=DIRECT_START", job.sessionId(), job.eventId());
          evaluationService.evaluate(job.sessionId(), job.tenantId());
          log.info("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=DIRECT_COMPLETE", job.sessionId(), job.eventId());
        } catch (InterruptedException ie) {
          Thread.currentThread().interrupt();
        } catch (Exception ex) {
          log.error("[ROLEPLAY-EVAL] sessionId={} eventId={} stage=DIRECT_ERROR: {}",
              job.sessionId(), job.eventId(), ex.getMessage(), ex);
        } finally {
          TenantContextHolder.clear();
        }
      });
    }
  }
}
