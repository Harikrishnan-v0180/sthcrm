package in.thebotcompany.sthcrm.notifications.service;

import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
public class NotificationEventPublisher {

  private static final Logger log = LoggerFactory.getLogger(NotificationEventPublisher.class);

  private final RabbitTemplate rabbitTemplate;

  public NotificationEventPublisher(RabbitTemplate rabbitTemplate) {
    this.rabbitTemplate = rabbitTemplate;
  }

  public void publish(NotificationEvent event) {
    try {
      rabbitTemplate.convertAndSend(
          RabbitMQConfig.NOTIFICATION_EXCHANGE,
          RabbitMQConfig.NOTIFICATION_ROUTING_KEY,
          event);
    } catch (Exception e) {
      log.error(
          "Failed to publish notification event for user {} type {}",
          event.userId(),
          event.type(),
          e);
    }
  }
}
