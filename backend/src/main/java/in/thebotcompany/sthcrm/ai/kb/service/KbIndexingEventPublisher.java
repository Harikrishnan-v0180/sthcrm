package in.thebotcompany.sthcrm.ai.kb.service;

import in.thebotcompany.sthcrm.ai.kb.dto.KbIndexingEvent;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Publishes KB indexing requests to RabbitMQ.
 *
 * <p>Why this is more careful than a one-line {@code rabbitTemplate.send}: the
 * indexer consumer reads the document row from the DB. If we publish inside a
 * transaction that hasn't committed yet, the consumer (running on a different
 * thread) races the writer and {@code findById} returns empty — the indexing
 * silently fails. We hit this exact bug uploading the STH training doc.
 *
 * <p>Fix: when called inside an active transaction, defer the actual send
 * until {@code afterCommit}. Outside a transaction (no synchronization
 * active) we publish immediately as before.
 */
@Component
public class KbIndexingEventPublisher {

  private static final Logger log = LoggerFactory.getLogger(KbIndexingEventPublisher.class);

  private final RabbitTemplate rabbitTemplate;

  public KbIndexingEventPublisher(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  public void publish(KbIndexingEvent event) {
    if (TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.registerSynchronization(
          new TransactionSynchronization() {
            @Override
            public void afterCommit() {
              doPublish(event);
            }
          });
      log.debug("Deferred KB indexing publish until afterCommit for documentId={}",
          event.documentId());
    } else {
      doPublish(event);
    }
  }

  private void doPublish(KbIndexingEvent event) {
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.KB_INDEXING_EXCHANGE,
          RabbitMQConfig.KB_INDEXING_ROUTING_KEY,
          event);
      log.info("Published KB indexing request for documentId={}", event.documentId());
    } catch (Exception e) {
      log.error(
          "Failed to publish KB indexing event for documentId={}", event.documentId(), e);
    }
  }
}
