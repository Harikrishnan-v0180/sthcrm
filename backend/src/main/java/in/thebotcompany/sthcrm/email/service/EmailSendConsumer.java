package in.thebotcompany.sthcrm.email.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.email.dto.SendEmailRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class EmailSendConsumer {

  private static final Logger log = LoggerFactory.getLogger(EmailSendConsumer.class);

  private final EmailService emailService;

  public EmailSendConsumer(EmailService emailService) {
    this.emailService = emailService;
  }

  @RabbitListener(queues = RabbitMQConfig.EMAIL_SEND_QUEUE)
  public void processSendEmail(SendEmailRequest request) {
    try {
      emailService.sendEmail(request, null);
    } catch (Exception e) {
      log.error(
          "Failed to send email to {}: {}", request.toEmail(), e.getMessage(), e);
    } finally {
      TenantContextHolder.clear();
    }
  }
}
