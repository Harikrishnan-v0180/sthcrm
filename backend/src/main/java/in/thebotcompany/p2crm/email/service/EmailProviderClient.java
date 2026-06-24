package in.thebotcompany.p2crm.email.service;

import in.thebotcompany.p2crm.email.dto.SendEmailResult;
import in.thebotcompany.p2crm.email.entity.EmailProvider;

public interface EmailProviderClient {

  SendEmailResult sendEmail(
      String toEmail,
      String fromEmail,
      String fromName,
      String subject,
      String htmlBody,
      String textBody);

  EmailProvider getProvider();
}
