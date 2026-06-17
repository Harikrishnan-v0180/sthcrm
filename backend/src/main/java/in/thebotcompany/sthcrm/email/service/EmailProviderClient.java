package in.thebotcompany.sthcrm.email.service;

import in.thebotcompany.sthcrm.email.dto.SendEmailResult;
import in.thebotcompany.sthcrm.email.entity.EmailProvider;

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
