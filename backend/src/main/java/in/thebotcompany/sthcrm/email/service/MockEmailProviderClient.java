package in.thebotcompany.sthcrm.email.service;

import in.thebotcompany.sthcrm.email.dto.SendEmailResult;
import in.thebotcompany.sthcrm.email.entity.EmailProvider;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import in.thebotcompany.sthcrm.email.repo.EmailRepository;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(
    name = "app.email.provider",
    havingValue = "mock",
    matchIfMissing = true)
public class MockEmailProviderClient implements EmailProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockEmailProviderClient.class);

  private final EmailRepository emailRepository;
  private final ScheduledExecutorService scheduler =
      Executors.newSingleThreadScheduledExecutor();

  public MockEmailProviderClient(EmailRepository emailRepository) {
    this.emailRepository = emailRepository;
  }

  @Override
  public SendEmailResult sendEmail(
      String toEmail,
      String fromEmail,
      String fromName,
      String subject,
      String htmlBody,
      String textBody) {
    String providerMessageId = "MOCK-EMAIL-" + UUID.randomUUID();
    log.info(
        "Mock email to {}, subject='{}', providerMessageId={}",
        toEmail,
        subject,
        providerMessageId);
    return new SendEmailResult(providerMessageId, true, "Mock email sent");
  }

  public void simulateEmailLifecycle(UUID emailId) {
    boolean willBounce = ThreadLocalRandom.current().nextInt(20) == 0; // ~5%

    if (willBounce) {
      scheduler.schedule(() -> updateStatus(emailId, EmailStatus.bounced), 2, TimeUnit.SECONDS);
      return;
    }

    scheduler.schedule(() -> updateStatus(emailId, EmailStatus.sent), 1, TimeUnit.SECONDS);
    scheduler.schedule(() -> updateStatus(emailId, EmailStatus.delivered), 3, TimeUnit.SECONDS);

    // ~50% chance of open
    if (ThreadLocalRandom.current().nextBoolean()) {
      scheduler.schedule(() -> simulateOpen(emailId), 6, TimeUnit.SECONDS);

      // ~30% chance of click (only if opened)
      if (ThreadLocalRandom.current().nextInt(10) < 3) {
        scheduler.schedule(() -> simulateClick(emailId), 9, TimeUnit.SECONDS);
      }
    }
  }

  @Transactional
  protected void updateStatus(UUID emailId, EmailStatus status) {
    try {
      emailRepository
          .findById(emailId)
          .ifPresent(
              email -> {
                email.setStatus(status);
                switch (status) {
                  case sent -> email.setSentAt(Instant.now());
                  case delivered -> email.setDeliveredAt(Instant.now());
                  case bounced -> email.setBouncedAt(Instant.now());
                  default -> {}
                }
                emailRepository.save(email);
                log.info("Mock email {} status -> {}", emailId, status);
              });
    } catch (Exception e) {
      log.warn("Mock status update failed for email {}: {}", emailId, e.getMessage());
    }
  }

  @Transactional
  protected void simulateOpen(UUID emailId) {
    try {
      emailRepository
          .findById(emailId)
          .ifPresent(
              email -> {
                if (email.getOpenedAt() == null) {
                  email.setOpenedAt(Instant.now());
                }
                email.setOpenCount(email.getOpenCount() + 1);
                email.setStatus(EmailStatus.opened);
                emailRepository.save(email);
                log.info("Mock email {} opened", emailId);
              });
    } catch (Exception e) {
      log.warn("Mock open simulation failed for email {}: {}", emailId, e.getMessage());
    }
  }

  @Transactional
  protected void simulateClick(UUID emailId) {
    try {
      emailRepository
          .findById(emailId)
          .ifPresent(
              email -> {
                if (email.getClickedAt() == null) {
                  email.setClickedAt(Instant.now());
                }
                email.setClickCount(email.getClickCount() + 1);
                email.setStatus(EmailStatus.clicked);
                emailRepository.save(email);
                log.info("Mock email {} clicked", emailId);
              });
    } catch (Exception e) {
      log.warn("Mock click simulation failed for email {}: {}", emailId, e.getMessage());
    }
  }

  @Override
  public EmailProvider getProvider() {
    return EmailProvider.mock;
  }
}
