package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.service.LeadScoringEventPublisher;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import in.thebotcompany.sthcrm.whatsapp.dto.BroadcastRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.BroadcastResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.BroadcastResult;
import in.thebotcompany.sthcrm.whatsapp.dto.CreateCampaignRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.CreateTemplateRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageRequest;
import in.thebotcompany.sthcrm.whatsapp.entity.BroadcastStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppBroadcast;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppBroadcastRepository;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageResult;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppCampaignResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppMessageResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppTemplateResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppWebhookEvent;
import in.thebotcompany.sthcrm.whatsapp.entity.CampaignStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.TemplateMetaStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppCampaign;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppTemplate;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppCampaignRepository;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppMessageRepository;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppTemplateRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class WhatsAppService {

  private static final Logger log = LoggerFactory.getLogger(WhatsAppService.class);

  private final WhatsAppMessageRepository messageRepository;
  private final WhatsAppTemplateRepository templateRepository;
  private final WhatsAppCampaignRepository campaignRepository;
  private final LeadRepository leadRepository;
  private final UserRepository userRepository;
  private final WhatsAppProviderClient providerClient;
  private final NotificationEventPublisher notificationEventPublisher;
  private final LeadScoringEventPublisher scoringEventPublisher;
  private final NudgeService nudgeService;
  private final InboundMessageClassifier inboundClassifier;
  private final ObjectMapper objectMapper;
  private final WhatsAppBroadcastRepository broadcastRepository;
  private final BroadcastDispatcher broadcastDispatcher;

  public WhatsAppService(
      WhatsAppMessageRepository messageRepository,
      WhatsAppTemplateRepository templateRepository,
      WhatsAppCampaignRepository campaignRepository,
      LeadRepository leadRepository,
      UserRepository userRepository,
      WhatsAppProviderClient providerClient,
      NotificationEventPublisher notificationEventPublisher,
      LeadScoringEventPublisher scoringEventPublisher,
      NudgeService nudgeService,
      InboundMessageClassifier inboundClassifier,
      ObjectMapper objectMapper,
      WhatsAppBroadcastRepository broadcastRepository,
      BroadcastDispatcher broadcastDispatcher) {
    this.messageRepository = messageRepository;
    this.templateRepository = templateRepository;
    this.campaignRepository = campaignRepository;
    this.leadRepository = leadRepository;
    this.userRepository = userRepository;
    this.providerClient = providerClient;
    this.notificationEventPublisher = notificationEventPublisher;
    this.scoringEventPublisher = scoringEventPublisher;
    this.nudgeService = nudgeService;
    this.inboundClassifier = inboundClassifier;
    this.objectMapper = objectMapper;
    this.broadcastRepository = broadcastRepository;
    this.broadcastDispatcher = broadcastDispatcher;
  }

  @Transactional
  public WhatsAppMessageResponse sendMessage(SendMessageRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Lead lead =
        leadRepository
            .findByIdAndTenantId(request.leadId(), tenantId)
            .orElseThrow(
                () -> new WhatsAppException("Lead not found", HttpStatus.NOT_FOUND));

    WhatsAppMessage msg = new WhatsAppMessage();
    msg.setTenantId(tenantId);
    msg.setLeadId(request.leadId());
    msg.setExecutiveUserId(currentUserId);
    msg.setDirection(MessageDirection.outbound);
    msg.setMessageType(
        request.messageType() != null ? request.messageType() : WhatsAppMessageType.text);
    msg.setContent(request.content());
    msg.setTemplateName(request.templateName());
    msg.setTemplateVariablesJson(request.templateVariablesJson());
    msg.setMediaUrl(request.mediaUrl());
    msg.setMediaType(request.mediaType());
    msg.setCustomerPhone(request.customerPhone());
    msg.setProvider(providerClient.getProvider());
    msg.setStatus(WhatsAppMessageStatus.queued);
    msg = messageRepository.save(msg);

    SendMessageResult result =
        providerClient.sendMessage(
            request.customerPhone(),
            request.content(),
            msg.getMessageType(),
            request.templateName(),
            request.templateVariablesJson(),
            request.mediaUrl());

    if (result.success()) {
      msg.setProviderMessageId(result.providerMessageId());
      msg.setSentAt(Instant.now());
      msg.setStatus(WhatsAppMessageStatus.sent);
      messageRepository.save(msg);

      lead.setLastContactedAt(Instant.now());
      leadRepository.save(lead);

      if (providerClient instanceof MockWhatsAppProviderClient mockClient) {
        mockClient.simulateMessageLifecycle(msg.getId());
      }
    } else {
      msg.setStatus(WhatsAppMessageStatus.failed);
      msg.setFailedReason(result.message());
      messageRepository.save(msg);
      throw new WhatsAppException(
          "Message send failed: " + result.message(), HttpStatus.BAD_GATEWAY);
    }

    return toResponse(msg);
  }

  @Transactional(readOnly = true)
  public List<WhatsAppMessageResponse> getMessagesByLead(UUID leadId) {
    return messageRepository.findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public Page<WhatsAppMessageResponse> listMessages(
      UUID leadId,
      MessageDirection direction,
      WhatsAppMessageStatus status,
      Instant dateFrom,
      Instant dateTo,
      Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return messageRepository
        .findByTenantFiltered(
            tenantId,
            leadId,
            direction != null ? direction.name() : null,
            status != null ? status.name() : null,
            dateFrom,
            dateTo,
            pageable)
        .map(this::toResponse);
  }

  @Transactional
  public void processWebhookStatus(WhatsAppWebhookEvent event) {
    WhatsAppMessage msg = resolveMessage(event);
    if (msg == null) {
      log.warn(
          "Webhook status event for unknown message: providerMessageId={}",
          event.providerMessageId());
      return;
    }

    switch (event.eventType()) {
      case "sent" -> {
        msg.setStatus(WhatsAppMessageStatus.sent);
        msg.setSentAt(Instant.now());
      }
      case "delivered" -> {
        msg.setStatus(WhatsAppMessageStatus.delivered);
        msg.setDeliveredAt(Instant.now());
      }
      case "read" -> {
        msg.setStatus(WhatsAppMessageStatus.read);
        msg.setReadAt(Instant.now());
      }
      case "failed" -> {
        msg.setStatus(WhatsAppMessageStatus.failed);
        msg.setFailedReason(event.rawPayload());
      }
      default -> log.warn("Unknown WhatsApp webhook event type: {}", event.eventType());
    }

    messageRepository.save(msg);
    log.info(
        "WhatsApp webhook status processed: messageId={}, eventType={}",
        msg.getId(),
        event.eventType());
  }

  @Transactional
  public void processWebhookInbound(WhatsAppWebhookEvent event) {
    UUID tenantId = event.tenantId();
    String phone = event.providerMessageId();
    Lead lead = null;

    // The AiSensy webhook doesn't know which tenant the lead belongs to (it
    // only has a phone number). Resolve by looking up the lead first; that
    // gives us both the lead and the correct tenant in one shot.
    if (tenantId == null && phone != null) {
      lead = leadRepository.findLatestByPhoneAcrossTenants(phone).orElse(null);
      if (lead != null) {
        tenantId = lead.getTenantId();
      } else {
        log.warn("Inbound WhatsApp from unknown phone {} — dropping (no tenant)", phone);
        return;
      }
    }

    WhatsAppMessage msg = new WhatsAppMessage();
    msg.setTenantId(tenantId);
    msg.setDirection(MessageDirection.inbound);
    msg.setMessageType(WhatsAppMessageType.text);
    msg.setContent(event.rawPayload());
    msg.setCustomerPhone(phone);
    msg.setProviderMessageId(phone);
    msg.setStatus(WhatsAppMessageStatus.delivered);
    msg.setSentAt(Instant.now());
    msg.setDeliveredAt(Instant.now());
    msg.setProvider(providerClient.getProvider());

    if (lead != null) {
      msg.setLeadId(lead.getId());
    } else {
      // tenantId was passed in; still try to match a previous outbound message
      // to attach the lead.
      List<WhatsAppMessage> previousMessages =
          messageRepository.findByTenantIdAndCustomerPhoneAndDeletedAtIsNull(tenantId, phone);
      if (!previousMessages.isEmpty()) {
        WhatsAppMessage lastMsg = previousMessages.getFirst();
        msg.setLeadId(lastMsg.getLeadId());
        if (msg.getLeadId() != null) {
          lead = leadRepository.findById(msg.getLeadId()).orElse(null);
        }
      }
    }

    // Run Claude classification before saving so intent + suggested reply
    // land on the row in a single insert.
    InboundMessageClassifier.Classification c =
        inboundClassifier.classify(
            event.rawPayload(), lead == null ? null : lead.getFullName(), null);
    msg.setIntent(c.intent());
    msg.setSuggestedReply(c.suggestedReply());

    msg = messageRepository.save(msg);

    if (lead != null) {
      // Honor unsubscribe immediately \u2014 DPDP + Meta policy requires we stop
      // all outbound messaging on the next request, not the next session.
      if ("unsubscribe".equals(c.intent()) && !lead.isDoNotContact()) {
        lead.setDoNotContact(true);
        lead.setOptedOutAt(Instant.now());
        leadRepository.save(lead);
        log.info("Lead {} opted out via WhatsApp reply", lead.getId());
      }

      if (lead.getAssignedToUserId() != null) {
        String notifTitle =
            c.intent() == null
                ? "New WhatsApp message from " + msg.getCustomerPhone()
                : "WhatsApp [" + c.intent() + "] from " + lead.getFullName();
        String notifBody =
            c.suggestedReply() == null
                ? null
                : "Suggested reply: " + c.suggestedReply();

        notificationEventPublisher.publish(
            new NotificationEvent(
                tenantId,
                lead.getAssignedToUserId(),
                NotificationType.WHATSAPP_RECEIVED,
                notifTitle,
                notifBody,
                "lead",
                msg.getLeadId()));

        nudgeService.createNudge(
            tenantId,
            lead.getAssignedToUserId(),
            NotificationType.NUDGE_WHATSAPP_REPLY,
            "WhatsApp reply from lead",
            lead.getFullName() + " replied on WhatsApp \u2014 respond promptly",
            "lead",
            lead.getId());
      }

      scoringEventPublisher.publish(
          new LeadScoringEvent(tenantId, msg.getLeadId(), "whatsapp_reply"));
    }

    log.info(
        "Inbound WhatsApp message processed: messageId={}, intent={}",
        msg.getId(),
        c.intent());
  }

  @Transactional
  public WhatsAppTemplateResponse createTemplate(CreateTemplateRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    WhatsAppTemplate template = new WhatsAppTemplate();
    template.setTenantId(tenantId);
    template.setName(request.name());
    template.setCategory(request.category());
    template.setLanguage(request.language() != null ? request.language() : "en");
    template.setBodyText(request.bodyText());
    template.setVariablesJson(request.variablesJson());
    template.setMetaStatus(TemplateMetaStatus.draft);
    template = templateRepository.save(template);

    return WhatsAppTemplateResponse.fromEntity(template);
  }

  @Transactional(readOnly = true)
  public List<WhatsAppTemplateResponse> listTemplates() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return templateRepository.findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(tenantId)
        .stream()
        .map(WhatsAppTemplateResponse::fromEntity)
        .toList();
  }

  /**
   * Inbox left-rail data: one row per lead, sorted by most-recent message.
   * Returned shape matches the SQL projection in the repository.
   */
  @Transactional(readOnly = true)
  public List<in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppConversationResponse> listConversations() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return messageRepository.findConversationsForTenant(tenantId).stream()
        .map(
            row ->
                new in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppConversationResponse(
                    (UUID) row[0],
                    (String) row[1],
                    (String) row[2],
                    (String) row[3],
                    row[4] == null ? null : row[4].toString(),
                    (String) row[5],
                    row[6] == null ? null : row[6].toString(),
                    row[7] == null
                        ? null
                        : row[7] instanceof java.sql.Timestamp ts
                            ? ts.toInstant()
                            : (java.time.Instant) row[7]))
        .toList();
  }

  @Transactional
  public WhatsAppTemplateResponse updateTemplate(
      UUID templateId, in.thebotcompany.sthcrm.whatsapp.dto.UpdateTemplateRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    WhatsAppTemplate t =
        templateRepository
            .findById(templateId)
            .filter(x -> x.getTenantId().equals(tenantId) && x.getDeletedAt() == null)
            .orElseThrow(() -> new WhatsAppException("Template not found", HttpStatus.NOT_FOUND));
    t.setBodyText(request.bodyText());
    t = templateRepository.save(t);
    return WhatsAppTemplateResponse.fromEntity(t);
  }

  /**
   * Creates a broadcast row. If scheduledAt is null OR in the past, fires
   * immediately. If scheduledAt is in the future, returns with status=scheduled
   * and the @Scheduled poller will pick it up at the right time.
   */
  @Transactional
  public BroadcastResponse broadcast(BroadcastRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    WhatsAppBroadcast b = new WhatsAppBroadcast();
    b.setTenantId(tenantId);
    b.setName(request.name());
    b.setTemplateName(request.templateName());
    b.setMediaUrl(request.mediaUrl());
    b.setCreatedByUserId(currentUserId);
    b.setTotalCount(request.leadIds().size());
    b.setScheduledAt(request.scheduledAt());
    try {
      b.setLeadIdsJson(objectMapper.writeValueAsString(request.leadIds()));
      b.setVariablesJson(
          objectMapper.writeValueAsString(
              request.variables() == null ? List.of() : request.variables()));
    } catch (Exception e) {
      throw new WhatsAppException(
          "Could not serialize broadcast payload: " + e.getMessage(),
          HttpStatus.INTERNAL_SERVER_ERROR);
    }

    boolean fireNow =
        request.scheduledAt() == null || !request.scheduledAt().isAfter(Instant.now());
    b.setStatus(fireNow ? BroadcastStatus.running : BroadcastStatus.scheduled);
    b = broadcastRepository.save(b);

    if (fireNow) {
      // Fire-and-forget AFTER this @Transactional commits — otherwise the
      // async thread races us, queries broadcastRepository.findById, and gets
      // "not found" because the row is still inside our open tx. We register
      // an afterCommit hook so dispatch only kicks once the insert is durable.
      // A 500-lead broadcast that used to block 4 minutes still returns in
      // <100ms — the HTTP response goes back at end-of-tx, dispatch fires then.
      final UUID broadcastId = b.getId();
      final List<UUID> leadIds = request.leadIds();
      final List<String> variables = request.variables();
      TransactionSynchronizationManager.registerSynchronization(
          new TransactionSynchronization() {
            @Override
            public void afterCommit() {
              broadcastDispatcher.dispatch(broadcastId, leadIds, variables, currentUserId, tenantId);
            }
          });
    } else {
      log.info(
          "Broadcast '{}' scheduled for {} ({} leads)",
          b.getName(),
          b.getScheduledAt(),
          b.getTotalCount());
    }

    return BroadcastResponse.of(b);
  }

  /**
   * Actually fires the broadcast. Called inline for immediate sends, or by the
   * scheduled poller when a future broadcast's time arrives. Updates the row's
   * sent/skipped/failed counts as it goes.
   *
   * <p>Each send is its own outbound row; failures don't stop the batch.
   * Skipped leads are those with do_not_contact=true.
   */
  @Transactional
  public void executeBroadcast(
      UUID broadcastId, List<UUID> leadIds, List<String> variables, UUID userId) {
    // Reload fresh — the caller may have arrived here via @Async with a
    // detached entity whose @Version is stale relative to the row's current
    // state (which was just persisted by the synchronous broadcast() tx).
    WhatsAppBroadcast b =
        broadcastRepository
            .findById(broadcastId)
            .orElseThrow(
                () -> new WhatsAppException("Broadcast not found", HttpStatus.NOT_FOUND));
    UUID tenantId = b.getTenantId();
    b.setStatus(BroadcastStatus.running);
    b.setStartedAt(Instant.now());
    broadcastRepository.save(b);

    int sent = 0;
    int skipped = 0;
    int failed = 0;
    List<String> errors = new ArrayList<>();

    for (UUID leadId : leadIds) {
      Lead lead = leadRepository.findByIdAndTenantId(leadId, tenantId).orElse(null);
      if (lead == null) {
        failed++;
        errors.add(leadId + ": lead not found");
        continue;
      }
      if (lead.isDoNotContact()) {
        skipped++;
        continue;
      }

      try {
        List<String> resolvedVars = new ArrayList<>();
        if (variables != null) {
          for (String v : variables) {
            resolvedVars.add(interpolateLeadVars(v, lead));
          }
        }
        String varsJson = objectMapper.writeValueAsString(resolvedVars);

        SendMessageRequest sendReq =
            new SendMessageRequest(
                leadId,
                lead.getPhone(),
                "[broadcast:" + b.getName() + "]",
                WhatsAppMessageType.template,
                b.getTemplateName(),
                varsJson,
                b.getMediaUrl(),
                null);
        sendMessage(sendReq, userId);
        sent++;
      } catch (Exception e) {
        failed++;
        errors.add(
            (lead.getDisplayId() == null ? leadId.toString() : lead.getDisplayId())
                + ": "
                + (e.getMessage() == null ? "send failed" : e.getMessage()));
        log.warn("Broadcast send failed for lead {}: {}", leadId, e.getMessage());
      }
    }

    b.setSentCount(sent);
    b.setSkippedCount(skipped);
    b.setFailedCount(failed);
    b.setStatus(failed == leadIds.size() ? BroadcastStatus.failed : BroadcastStatus.completed);
    b.setCompletedAt(Instant.now());
    try {
      b.setErrorsJson(objectMapper.writeValueAsString(errors));
    } catch (Exception ignored) {
      // not fatal — errors are also in logs
    }
    broadcastRepository.save(b);

    log.info(
        "Broadcast '{}' completed: total={} sent={} skipped={} failed={}",
        b.getName(),
        leadIds.size(),
        sent,
        skipped,
        failed);
  }

  /**
   * Cancels a still-scheduled broadcast. Only valid if status=scheduled; once
   * running or completed, there's nothing left to stop (templates already on
   * their way through AiSensy). Returns the updated row.
   */
  @Transactional
  public BroadcastResponse cancelBroadcast(UUID broadcastId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    WhatsAppBroadcast b =
        broadcastRepository
            .findById(broadcastId)
            .filter(x -> x.getTenantId().equals(tenantId) && x.getDeletedAt() == null)
            .orElseThrow(
                () -> new WhatsAppException("Broadcast not found", HttpStatus.NOT_FOUND));

    if (b.getStatus() != BroadcastStatus.scheduled) {
      throw new WhatsAppException(
          "Only scheduled broadcasts can be cancelled (current status: "
              + b.getStatus()
              + ")",
          HttpStatus.BAD_REQUEST);
    }

    b.setStatus(BroadcastStatus.cancelled);
    b.setCompletedAt(Instant.now());
    b = broadcastRepository.save(b);
    log.info("Broadcast {} cancelled", broadcastId);
    return BroadcastResponse.of(b);
  }

  @Transactional(readOnly = true)
  public List<BroadcastResponse> listBroadcasts() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return broadcastRepository
        .findByTenantIdAndDeletedAtIsNullOrderByCreatedAtDesc(tenantId)
        .stream()
        .map(BroadcastResponse::of)
        .toList();
  }

  /**
   * Called by the scheduled poller. Re-hydrates the lead IDs + variables from
   * the persisted JSON and fires the broadcast.
   */
  @Transactional
  public void executeScheduledBroadcast(WhatsAppBroadcast b) {
    TenantContextHolder.setTenantId(b.getTenantId());
    try {
      List<UUID> leadIds =
          objectMapper.readValue(
              b.getLeadIdsJson(),
              objectMapper
                  .getTypeFactory()
                  .constructCollectionType(List.class, UUID.class));
      List<String> variables =
          b.getVariablesJson() == null
              ? List.of()
              : objectMapper.readValue(
                  b.getVariablesJson(),
                  objectMapper
                      .getTypeFactory()
                      .constructCollectionType(List.class, String.class));
      executeBroadcast(b.getId(), leadIds, variables, b.getCreatedByUserId());
    } catch (Exception e) {
      log.error("Scheduled broadcast {} failed to deserialize: {}", b.getId(), e.getMessage());
      b.setStatus(BroadcastStatus.failed);
      b.setCompletedAt(Instant.now());
      broadcastRepository.save(b);
    } finally {
      TenantContextHolder.clear();
    }
  }

  /** Kept as legacy adapter; new callers should use {@link #broadcast}. */
  @SuppressWarnings("unused")
  private BroadcastResult legacyBroadcastResult(BroadcastResponse r, List<String> errors) {
    return new BroadcastResult(
        r.name(), r.totalCount(), r.sentCount(), r.skippedCount(), r.failedCount(), errors);
  }

  private static String interpolateLeadVars(String raw, Lead lead) {
    if (raw == null || raw.isEmpty()) return "";
    String name = lead.getFullName() == null ? "" : lead.getFullName();
    String first = name.isEmpty() ? "" : name.split("\\s+", 2)[0];
    return raw
        .replace("{{lead.name}}", name)
        .replace("{{lead.firstName}}", first)
        .replace("{{lead.phone}}", lead.getPhone() == null ? "" : lead.getPhone())
        .replace("{{lead.email}}", lead.getEmail() == null ? "" : lead.getEmail())
        .replace("{{lead.displayId}}", lead.getDisplayId() == null ? "" : lead.getDisplayId());
  }

  @Transactional
  public WhatsAppCampaignResponse createCampaign(
      CreateCampaignRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    WhatsAppTemplate template =
        templateRepository
            .findById(request.templateId())
            .orElseThrow(
                () -> new WhatsAppException("Template not found", HttpStatus.NOT_FOUND));

    WhatsAppCampaign campaign = new WhatsAppCampaign();
    campaign.setTenantId(tenantId);
    campaign.setName(request.name());
    campaign.setTemplateId(request.templateId());
    campaign.setAudienceFilterJson(request.audienceFilterJson());
    campaign.setAudienceCount(request.audienceCount());
    campaign.setStatus(CampaignStatus.draft);
    campaign.setScheduledAt(request.scheduledAt());
    campaign.setCreatedByUserId(currentUserId);
    campaign = campaignRepository.save(campaign);

    return WhatsAppCampaignResponse.fromEntity(campaign, template.getName());
  }

  @Transactional
  public WhatsAppCampaignResponse launchCampaign(UUID campaignId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    WhatsAppCampaign campaign =
        campaignRepository
            .findByIdAndTenantId(campaignId, tenantId)
            .orElseThrow(
                () -> new WhatsAppException("Campaign not found", HttpStatus.NOT_FOUND));

    if (campaign.getStatus() != CampaignStatus.draft
        && campaign.getStatus() != CampaignStatus.scheduled) {
      throw new WhatsAppException(
          "Campaign can only be launched from draft or scheduled status");
    }

    WhatsAppTemplate template =
        templateRepository
            .findById(campaign.getTemplateId())
            .orElseThrow(
                () -> new WhatsAppException("Template not found", HttpStatus.NOT_FOUND));

    if (template.getMetaStatus() != TemplateMetaStatus.approved
        && template.getMetaStatus() != TemplateMetaStatus.draft) {
      throw new WhatsAppException(
          "Template must be approved before launching a campaign");
    }

    campaign.setStatus(CampaignStatus.running);
    campaign.setStartedAt(Instant.now());
    campaign = campaignRepository.save(campaign);

    log.info(
        "Campaign {} launched, audienceCount={}",
        campaign.getId(),
        campaign.getAudienceCount());

    // In a real implementation, we would publish messages to the WHATSAPP_SEND_QUEUE
    // for each lead in the audience. For now, mark as completed immediately.
    campaign.setStatus(CampaignStatus.completed);
    campaign.setCompletedAt(Instant.now());
    campaign = campaignRepository.save(campaign);

    return WhatsAppCampaignResponse.fromEntity(campaign, template.getName());
  }

  @Transactional(readOnly = true)
  public WhatsAppCampaignResponse getCampaignStats(UUID campaignId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    WhatsAppCampaign campaign =
        campaignRepository
            .findByIdAndTenantId(campaignId, tenantId)
            .orElseThrow(
                () -> new WhatsAppException("Campaign not found", HttpStatus.NOT_FOUND));

    String templateName = null;
    if (campaign.getTemplateId() != null) {
      templateName =
          templateRepository
              .findById(campaign.getTemplateId())
              .map(WhatsAppTemplate::getName)
              .orElse(null);
    }

    return WhatsAppCampaignResponse.fromEntity(campaign, templateName);
  }

  private WhatsAppMessage resolveMessage(WhatsAppWebhookEvent event) {
    if (event.messageId() != null) {
      return messageRepository.findById(event.messageId()).orElse(null);
    }
    return messageRepository
        .findByProviderMessageIdAndDeletedAtIsNull(event.providerMessageId())
        .orElse(null);
  }

  private WhatsAppMessageResponse toResponse(WhatsAppMessage m) {
    String leadDisplayId = null;
    String leadName = null;
    String executiveName = null;

    if (m.getLeadId() != null) {
      Lead lead = leadRepository.findById(m.getLeadId()).orElse(null);
      if (lead != null) {
        leadDisplayId = lead.getDisplayId();
        leadName = lead.getFullName();
      }
    }

    if (m.getExecutiveUserId() != null) {
      User user = userRepository.findById(m.getExecutiveUserId()).orElse(null);
      if (user != null) {
        executiveName = user.getFullName();
      }
    }

    return WhatsAppMessageResponse.fromEntity(m, leadDisplayId, leadName, executiveName);
  }
}
