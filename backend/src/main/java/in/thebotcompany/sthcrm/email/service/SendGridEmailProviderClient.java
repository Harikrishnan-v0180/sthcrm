package in.thebotcompany.sthcrm.email.service;

import com.sendgrid.Method;
import com.sendgrid.Request;
import com.sendgrid.Response;
import com.sendgrid.SendGrid;
import com.sendgrid.helpers.mail.Mail;
import com.sendgrid.helpers.mail.objects.Content;
import com.sendgrid.helpers.mail.objects.Email;
import com.sendgrid.helpers.mail.objects.Personalization;
import in.thebotcompany.sthcrm.email.dto.SendEmailResult;
import in.thebotcompany.sthcrm.email.entity.EmailProvider;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.email.provider", havingValue = "sendgrid")
public class SendGridEmailProviderClient implements EmailProviderClient {

  private static final Logger log = LoggerFactory.getLogger(SendGridEmailProviderClient.class);

  private final SendGrid sendGrid;

  public SendGridEmailProviderClient(@Value("${app.email.sendgrid.api-key}") String apiKey) {
    this.sendGrid = new SendGrid(apiKey);
    log.info("SendGrid email provider initialized");
  }

  @Override
  public SendEmailResult sendEmail(
      String toEmail,
      String fromEmail,
      String fromName,
      String subject,
      String htmlBody,
      String textBody) {
    try {
      Email from = new Email(fromEmail, fromName);
      Email to = new Email(toEmail);

      Mail mail = new Mail();
      mail.setFrom(from);
      mail.setSubject(subject);

      Personalization personalization = new Personalization();
      personalization.addTo(to);
      mail.addPersonalization(personalization);

      if (htmlBody != null && !htmlBody.isBlank()) {
        mail.addContent(new Content("text/html", htmlBody));
      }
      if (textBody != null && !textBody.isBlank()) {
        mail.addContent(new Content("text/plain", textBody));
      }

      Request request = new Request();
      request.setMethod(Method.POST);
      request.setEndpoint("mail/send");
      request.setBody(mail.build());

      Response response = sendGrid.api(request);
      int statusCode = response.getStatusCode();

      if (statusCode >= 200 && statusCode < 300) {
        String messageId = response.getHeaders().get("X-Message-Id");
        log.info(
            "SendGrid email sent to {}, messageId={}, status={}", toEmail, messageId, statusCode);
        return new SendEmailResult(
            messageId != null ? messageId : "", true, "Email sent successfully");
      } else {
        log.error(
            "SendGrid email failed: status={}, body={}", statusCode, response.getBody());
        throw new EmailException(
            "SendGrid returned error status " + statusCode + ": " + response.getBody(),
            HttpStatus.BAD_GATEWAY);
      }

    } catch (EmailException e) {
      throw e;
    } catch (IOException e) {
      log.error("SendGrid email to {} failed: {}", toEmail, e.getMessage());
      throw new EmailException(
          "Failed to send email via SendGrid: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public EmailProvider getProvider() {
    return EmailProvider.sendgrid;
  }
}
