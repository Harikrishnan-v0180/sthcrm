package in.thebotcompany.sthcrm.email.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.email.dto.CreateEmailTemplateRequest;
import in.thebotcompany.sthcrm.email.dto.EmailResponse;
import in.thebotcompany.sthcrm.email.dto.EmailTemplateResponse;
import in.thebotcompany.sthcrm.email.dto.EmailWebhookEvent;
import in.thebotcompany.sthcrm.email.dto.SendEmailRequest;
import in.thebotcompany.sthcrm.email.dto.SendEmailResult;
import in.thebotcompany.sthcrm.email.dto.UpdateEmailTemplateRequest;
import in.thebotcompany.sthcrm.email.entity.Email;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import in.thebotcompany.sthcrm.email.entity.EmailTemplate;
import in.thebotcompany.sthcrm.email.repo.EmailRepository;
import in.thebotcompany.sthcrm.email.repo.EmailTemplateRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmailService {

  private static final Logger log = LoggerFactory.getLogger(EmailService.class);

  private final EmailRepository emailRepository;
  private final EmailTemplateRepository templateRepository;
  private final LeadRepository leadRepository;
  private final UserRepository userRepository;
  private final EmailProviderClient providerClient;
  private final NotificationEventPublisher notificationEventPublisher;
  private final NudgeService nudgeService;
  private final EmailTemplateRenderer renderer;
  private final ObjectMapper objectMapper;

  @Value("${app.email.from-address:noreply@sthcrm.in}")
  private String defaultFromAddress;

  @Value("${app.email.from-name:Sri Tirumala Housing}")
  private String defaultFromName;

  public EmailService(
      EmailRepository emailRepository,
      EmailTemplateRepository templateRepository,
      LeadRepository leadRepository,
      UserRepository userRepository,
      EmailProviderClient providerClient,
      NotificationEventPublisher notificationEventPublisher,
      NudgeService nudgeService,
      EmailTemplateRenderer renderer,
      ObjectMapper objectMapper) {
    this.emailRepository = emailRepository;
    this.templateRepository = templateRepository;
    this.leadRepository = leadRepository;
    this.userRepository = userRepository;
    this.providerClient = providerClient;
    this.notificationEventPublisher = notificationEventPublisher;
    this.nudgeService = nudgeService;
    this.renderer = renderer;
    this.objectMapper = objectMapper;
  }

  @Transactional
  public EmailResponse sendEmail(SendEmailRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Lead lead =
        leadRepository
            .findByIdAndTenantId(request.leadId(), tenantId)
            .orElseThrow(() -> new EmailException("Lead not found", HttpStatus.NOT_FOUND));

    // If a templateId is provided, render subject + body from that template.
    String renderedSubject = request.subject();
    String renderedInnerHtml = request.htmlBody();
    String renderedText = request.textBody();
    if (request.templateId() != null) {
      EmailTemplate tpl =
          templateRepository
              .findByIdAndTenantId(request.templateId(), tenantId)
              .orElseThrow(
                  () -> new EmailException("Template not found", HttpStatus.NOT_FOUND));
      renderedSubject =
          renderer.interpolate(tpl.getSubjectTemplate(), request.templateVariablesJson());
      renderedInnerHtml =
          renderer.interpolate(tpl.getHtmlBodyTemplate(), request.templateVariablesJson());
      if (tpl.getTextBodyTemplate() != null) {
        renderedText = renderer.interpolate(tpl.getTextBodyTemplate(), request.templateVariablesJson());
      }
    }

    // Always wrap final HTML in the STH-branded shell (no-op if already wrapped).
    String wrappedHtml = renderer.wrap(renderedSubject, renderedInnerHtml);

    Email email = new Email();
    email.setTenantId(tenantId);
    email.setLeadId(request.leadId());
    email.setExecutiveUserId(currentUserId);
    email.setToEmail(request.toEmail());
    email.setFromEmail(defaultFromAddress);
    email.setFromName(defaultFromName);
    email.setSubject(renderedSubject);
    email.setHtmlBody(wrappedHtml);
    email.setTextBody(renderedText);
    email.setTemplateId(request.templateId());
    email.setTemplateVariablesJson(request.templateVariablesJson());
    email.setProvider(providerClient.getProvider());
    email.setStatus(EmailStatus.queued);
    email = emailRepository.save(email);

    SendEmailResult result =
        providerClient.sendEmail(
            request.toEmail(),
            defaultFromAddress,
            defaultFromName,
            renderedSubject,
            wrappedHtml,
            renderedText);

    if (result.success()) {
      email.setProviderMessageId(result.providerMessageId());
      email.setSentAt(Instant.now());
      email.setStatus(EmailStatus.sent);
      emailRepository.save(email);

      lead.setLastContactedAt(Instant.now());
      leadRepository.save(lead);

      if (providerClient instanceof MockEmailProviderClient mockClient) {
        mockClient.simulateEmailLifecycle(email.getId());
      }

      notificationEventPublisher.publish(
          new NotificationEvent(
              tenantId,
              currentUserId,
              NotificationType.EMAIL_SENT,
              "Email sent to " + request.toEmail() + ": " + request.subject(),
              null,
              "lead",
              request.leadId()));
    } else {
      email.setStatus(EmailStatus.failed);
      email.setFailedReason(result.message());
      emailRepository.save(email);
      throw new EmailException("Email send failed: " + result.message(), HttpStatus.BAD_GATEWAY);
    }

    return toResponse(email);
  }

  /**
   * Send a templated email programmatically (used by scheduled reminders / system flows). Looks up
   * the template by name within the tenant, interpolates variables, wraps in the branded shell,
   * persists, and dispatches via the configured provider. Failures are logged, not thrown — callers
   * are batch jobs that should continue past individual misses.
   */
  @Transactional
  public void sendTemplated(
      UUID tenantId,
      String templateName,
      String toEmail,
      Map<String, String> variables,
      UUID leadId,
      UUID executiveUserId) {
    EmailTemplate tpl =
        templateRepository
            .findByTenantIdAndNameAndDeletedAtIsNull(tenantId, templateName)
            .orElse(null);
    if (tpl == null || !tpl.isActive()) {
      log.warn("sendTemplated skipped — template '{}' not found for tenant {}", templateName, tenantId);
      return;
    }

    String variablesJson;
    try {
      variablesJson = objectMapper.writeValueAsString(variables);
    } catch (Exception e) {
      log.warn("sendTemplated: could not serialize variables for '{}': {}", templateName, e.getMessage());
      variablesJson = "{}";
    }

    String subject = renderer.interpolate(tpl.getSubjectTemplate(), variablesJson);
    String inner = renderer.interpolate(tpl.getHtmlBodyTemplate(), variablesJson);
    String text =
        tpl.getTextBodyTemplate() != null
            ? renderer.interpolate(tpl.getTextBodyTemplate(), variablesJson)
            : null;
    String wrapped = renderer.wrap(subject, inner);

    Email email = new Email();
    email.setTenantId(tenantId);
    email.setLeadId(leadId);
    email.setExecutiveUserId(executiveUserId);
    email.setToEmail(toEmail);
    email.setFromEmail(defaultFromAddress);
    email.setFromName(defaultFromName);
    email.setSubject(subject);
    email.setHtmlBody(wrapped);
    email.setTextBody(text);
    email.setTemplateId(tpl.getId());
    email.setTemplateVariablesJson(variablesJson);
    email.setProvider(providerClient.getProvider());
    email.setStatus(EmailStatus.queued);
    email = emailRepository.save(email);

    try {
      SendEmailResult result =
          providerClient.sendEmail(
              toEmail, defaultFromAddress, defaultFromName, subject, wrapped, text);
      if (result.success()) {
        email.setProviderMessageId(result.providerMessageId());
        email.setSentAt(Instant.now());
        email.setStatus(EmailStatus.sent);
      } else {
        email.setStatus(EmailStatus.failed);
        email.setFailedReason(result.message());
      }
      emailRepository.save(email);
    } catch (Exception e) {
      email.setStatus(EmailStatus.failed);
      email.setFailedReason(e.getMessage());
      emailRepository.save(email);
      log.warn("sendTemplated '{}' to {} failed: {}", templateName, toEmail, e.getMessage());
    }
  }

  @Transactional(readOnly = true)
  public List<EmailResponse> getEmailsByLead(UUID leadId) {
    return emailRepository.findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public Page<EmailResponse> listEmails(
      UUID leadId, EmailStatus status, Instant dateFrom, Instant dateTo, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return emailRepository
        .findByTenantFiltered(
            tenantId,
            leadId,
            status != null ? status.name() : null,
            dateFrom,
            dateTo,
            pageable)
        .map(this::toResponse);
  }

  @Transactional
  public void processWebhookStatus(EmailWebhookEvent event) {
    Email email = resolveEmail(event);
    if (email == null) {
      log.warn(
          "Webhook status event for unknown email: providerMessageId={}",
          event.providerMessageId());
      return;
    }

    switch (event.eventType()) {
      case "sent" -> {
        email.setStatus(EmailStatus.sent);
        email.setSentAt(Instant.now());
      }
      case "delivered" -> {
        email.setStatus(EmailStatus.delivered);
        email.setDeliveredAt(Instant.now());
      }
      case "opened" -> {
        boolean firstOpen = email.getOpenedAt() == null;
        if (firstOpen) {
          email.setOpenedAt(Instant.now());
        }
        email.setOpenCount(email.getOpenCount() + 1);
        email.setStatus(EmailStatus.opened);

        if (firstOpen
            && email.getLeadId() != null
            && email.getExecutiveUserId() != null) {
          nudgeService.createNudge(
              email.getTenantId(),
              email.getExecutiveUserId(),
              NotificationType.NUDGE_EMAIL_OPENED,
              "Email opened by lead",
              "Your email \""
                  + email.getSubject()
                  + "\" was just opened \u2014 good time to follow up",
              "lead",
              email.getLeadId());
        }
      }
      case "clicked" -> {
        if (email.getClickedAt() == null) {
          email.setClickedAt(Instant.now());
        }
        email.setClickCount(email.getClickCount() + 1);
        email.setStatus(EmailStatus.clicked);
      }
      case "bounced" -> {
        email.setStatus(EmailStatus.bounced);
        email.setBouncedAt(Instant.now());
        email.setFailedReason(event.rawPayload());
      }
      case "failed" -> {
        email.setStatus(EmailStatus.failed);
        email.setFailedReason(event.rawPayload());
      }
      default -> log.warn("Unknown email webhook event type: {}", event.eventType());
    }

    emailRepository.save(email);
    log.info(
        "Email webhook status processed: emailId={}, eventType={}",
        email.getId(),
        event.eventType());
  }

  @Transactional
  public void trackOpen(UUID emailId) {
    emailRepository
        .findById(emailId)
        .ifPresent(
            email -> {
              if (email.getOpenedAt() == null) {
                email.setOpenedAt(Instant.now());
              }
              email.setOpenCount(email.getOpenCount() + 1);
              if (email.getStatus() == EmailStatus.delivered) {
                email.setStatus(EmailStatus.opened);
              }
              emailRepository.save(email);
              log.info("Email {} open tracked, count={}", emailId, email.getOpenCount());
            });
  }

  @Transactional
  public void trackClick(UUID emailId) {
    emailRepository
        .findById(emailId)
        .ifPresent(
            email -> {
              if (email.getClickedAt() == null) {
                email.setClickedAt(Instant.now());
              }
              email.setClickCount(email.getClickCount() + 1);
              if (email.getStatus() == EmailStatus.delivered
                  || email.getStatus() == EmailStatus.opened) {
                email.setStatus(EmailStatus.clicked);
              }
              emailRepository.save(email);
              log.info("Email {} click tracked, count={}", emailId, email.getClickCount());
            });
  }

  @Transactional
  public EmailTemplateResponse createTemplate(CreateEmailTemplateRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    EmailTemplate template = new EmailTemplate();
    template.setTenantId(tenantId);
    template.setName(request.name());
    template.setCategory(request.category());
    template.setSubjectTemplate(request.subjectTemplate());
    template.setHtmlBodyTemplate(request.htmlBodyTemplate());
    template.setTextBodyTemplate(request.textBodyTemplate());
    template.setVariablesJson(request.variablesJson());
    template.setActive(true);
    template = templateRepository.save(template);

    return EmailTemplateResponse.fromEntity(template);
  }

  @Transactional
  public EmailTemplateResponse updateTemplate(UUID templateId, UpdateEmailTemplateRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    EmailTemplate template =
        templateRepository
            .findByIdAndTenantId(templateId, tenantId)
            .orElseThrow(() -> new EmailException("Template not found", HttpStatus.NOT_FOUND));

    if (request.name() != null) {
      template.setName(request.name());
    }
    if (request.category() != null) {
      template.setCategory(request.category());
    }
    if (request.subjectTemplate() != null) {
      template.setSubjectTemplate(request.subjectTemplate());
    }
    if (request.htmlBodyTemplate() != null) {
      template.setHtmlBodyTemplate(request.htmlBodyTemplate());
    }
    if (request.textBodyTemplate() != null) {
      template.setTextBodyTemplate(request.textBodyTemplate());
    }
    if (request.variablesJson() != null) {
      template.setVariablesJson(request.variablesJson());
    }
    if (request.isActive() != null) {
      template.setActive(request.isActive());
    }
    template = templateRepository.save(template);

    return EmailTemplateResponse.fromEntity(template);
  }

  @Transactional(readOnly = true)
  public List<EmailTemplateResponse> listTemplates() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return templateRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNull(tenantId).stream()
        .map(EmailTemplateResponse::fromEntity)
        .toList();
  }

  @Transactional(readOnly = true)
  public EmailTemplateResponse getTemplate(UUID templateId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    EmailTemplate template =
        templateRepository
            .findByIdAndTenantId(templateId, tenantId)
            .orElseThrow(() -> new EmailException("Template not found", HttpStatus.NOT_FOUND));

    return EmailTemplateResponse.fromEntity(template);
  }

  private Email resolveEmail(EmailWebhookEvent event) {
    if (event.emailId() != null) {
      return emailRepository.findById(event.emailId()).orElse(null);
    }
    return emailRepository
        .findByProviderMessageIdAndDeletedAtIsNull(event.providerMessageId())
        .orElse(null);
  }

  private EmailResponse toResponse(Email e) {
    String leadDisplayId = null;
    String leadName = null;
    String executiveName = null;

    if (e.getLeadId() != null) {
      Lead lead = leadRepository.findById(e.getLeadId()).orElse(null);
      if (lead != null) {
        leadDisplayId = lead.getDisplayId();
        leadName = lead.getFullName();
      }
    }

    if (e.getExecutiveUserId() != null) {
      User user = userRepository.findById(e.getExecutiveUserId()).orElse(null);
      if (user != null) {
        executiveName = user.getFullName();
      }
    }

    return EmailResponse.fromEntity(e, leadDisplayId, leadName, executiveName);
  }
}
