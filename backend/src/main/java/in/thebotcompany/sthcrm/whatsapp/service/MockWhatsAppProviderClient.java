package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageResult;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppProvider;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppMessageRepository;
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
    name = "app.whatsapp.provider",
    havingValue = "mock",
    matchIfMissing = true)
public class MockWhatsAppProviderClient implements WhatsAppProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockWhatsAppProviderClient.class);

  private final WhatsAppMessageRepository messageRepository;
  private final ScheduledExecutorService scheduler =
      Executors.newSingleThreadScheduledExecutor();

  public MockWhatsAppProviderClient(WhatsAppMessageRepository messageRepository) {
    this.messageRepository = messageRepository;
  }

  @Override
  public SendMessageResult sendMessage(
      String toPhone,
      String content,
      WhatsAppMessageType messageType,
      String templateName,
      String templateVariablesJson,
      String mediaUrl) {
    String providerMessageId = "MOCK-WA-" + UUID.randomUUID();
    log.info(
        "Mock WhatsApp message to {}, type={}, providerMessageId={}",
        toPhone,
        messageType,
        providerMessageId);
    return new SendMessageResult(providerMessageId, true, "Mock message sent");
  }

  public void simulateMessageLifecycle(UUID messageId) {
    scheduler.schedule(() -> updateStatus(messageId, WhatsAppMessageStatus.sent), 1, TimeUnit.SECONDS);
    scheduler.schedule(() -> updateStatus(messageId, WhatsAppMessageStatus.delivered), 3, TimeUnit.SECONDS);
    scheduler.schedule(() -> updateStatus(messageId, WhatsAppMessageStatus.read), 6, TimeUnit.SECONDS);

    // ~20% chance of simulated inbound reply
    if (ThreadLocalRandom.current().nextInt(5) == 0) {
      scheduler.schedule(() -> simulateInboundReply(messageId), 10, TimeUnit.SECONDS);
    }
  }

  @Transactional
  protected void updateStatus(UUID messageId, WhatsAppMessageStatus status) {
    try {
      messageRepository
          .findById(messageId)
          .ifPresent(
              msg -> {
                msg.setStatus(status);
                switch (status) {
                  case sent -> msg.setSentAt(Instant.now());
                  case delivered -> msg.setDeliveredAt(Instant.now());
                  case read -> msg.setReadAt(Instant.now());
                  default -> {}
                }
                messageRepository.save(msg);
                log.info("Mock WhatsApp message {} status -> {}", messageId, status);
              });
    } catch (Exception e) {
      log.warn("Mock status update failed for message {}: {}", messageId, e.getMessage());
    }
  }

  @Transactional
  protected void simulateInboundReply(UUID outboundMessageId) {
    try {
      messageRepository
          .findById(outboundMessageId)
          .ifPresent(
              outbound -> {
                WhatsAppMessage reply = new WhatsAppMessage();
                reply.setTenantId(outbound.getTenantId());
                reply.setLeadId(outbound.getLeadId());
                reply.setDirection(MessageDirection.inbound);
                reply.setMessageType(WhatsAppMessageType.text);
                reply.setContent("Thanks for reaching out! (Mock auto-reply)");
                reply.setCustomerPhone(outbound.getCustomerPhone());
                reply.setProviderMessageId("MOCK-WA-IN-" + UUID.randomUUID());
                reply.setStatus(WhatsAppMessageStatus.delivered);
                reply.setSentAt(Instant.now());
                reply.setDeliveredAt(Instant.now());
                reply.setProvider(WhatsAppProvider.mock);
                messageRepository.save(reply);
                log.info(
                    "Mock inbound WhatsApp reply created for lead {}",
                    outbound.getLeadId());
              });
    } catch (Exception e) {
      log.warn(
          "Mock inbound reply failed for message {}: {}", outboundMessageId, e.getMessage());
    }
  }

  @Override
  public WhatsAppProvider getProvider() {
    return WhatsAppProvider.mock;
  }
}
