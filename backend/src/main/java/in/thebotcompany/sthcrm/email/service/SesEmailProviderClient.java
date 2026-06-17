package in.thebotcompany.sthcrm.email.service;

import in.thebotcompany.sthcrm.email.dto.SendEmailResult;
import in.thebotcompany.sthcrm.email.entity.EmailProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.ses.model.Body;
import software.amazon.awssdk.services.ses.model.Destination;
import software.amazon.awssdk.services.ses.model.Message;
import software.amazon.awssdk.services.ses.model.SendEmailRequest;
import software.amazon.awssdk.services.ses.model.SendEmailResponse;
import software.amazon.awssdk.services.ses.model.SesException;

@Component
@ConditionalOnProperty(name = "app.email.provider", havingValue = "ses")
public class SesEmailProviderClient implements EmailProviderClient {

  private static final Logger log = LoggerFactory.getLogger(SesEmailProviderClient.class);

  private final SesClient sesClient;

  public SesEmailProviderClient(
      @Value("${app.aws.s3.region:ap-south-1}") String region,
      @Value("${app.aws.access-key-id:}") String accessKeyId,
      @Value("${app.aws.secret-access-key:}") String secretAccessKey) {
    AwsCredentialsProvider provider;
    if (accessKeyId != null
        && !accessKeyId.isBlank()
        && secretAccessKey != null
        && !secretAccessKey.isBlank()) {
      provider =
          StaticCredentialsProvider.create(
              AwsBasicCredentials.create(accessKeyId, secretAccessKey));
      log.info(
          "AWS SES email provider initialized with static credentials (region={})", region);
    } else {
      provider = DefaultCredentialsProvider.create();
      log.info("AWS SES email provider initialized with default credential chain (region={})", region);
    }
    this.sesClient =
        SesClient.builder().region(Region.of(region)).credentialsProvider(provider).build();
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
      String source =
          fromName != null && !fromName.isBlank()
              ? fromName + " <" + fromEmail + ">"
              : fromEmail;

      Body.Builder bodyBuilder = Body.builder();
      if (htmlBody != null && !htmlBody.isBlank()) {
        bodyBuilder.html(
            software.amazon.awssdk.services.ses.model.Content.builder()
                .charset("UTF-8")
                .data(htmlBody)
                .build());
      }
      if (textBody != null && !textBody.isBlank()) {
        bodyBuilder.text(
            software.amazon.awssdk.services.ses.model.Content.builder()
                .charset("UTF-8")
                .data(textBody)
                .build());
      }

      SendEmailRequest request =
          SendEmailRequest.builder()
              .source(source)
              .destination(Destination.builder().toAddresses(toEmail).build())
              .message(
                  Message.builder()
                      .subject(
                          software.amazon.awssdk.services.ses.model.Content.builder()
                              .charset("UTF-8")
                              .data(subject)
                              .build())
                      .body(bodyBuilder.build())
                      .build())
              .build();

      SendEmailResponse response = sesClient.sendEmail(request);
      String messageId = response.messageId();

      log.info("SES email sent to {}, messageId={}", toEmail, messageId);
      return new SendEmailResult(messageId, true, "Email sent successfully via SES");

    } catch (SesException e) {
      log.error("SES email to {} failed: {}", toEmail, e.getMessage());
      throw new EmailException(
          "Failed to send email via SES: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    } catch (Exception e) {
      log.error("SES email to {} failed: {}", toEmail, e.getMessage());
      throw new EmailException(
          "Failed to send email via SES: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public EmailProvider getProvider() {
    return EmailProvider.ses;
  }
}
