package in.thebotcompany.sthcrm.email.controller;

import in.thebotcompany.sthcrm.email.dto.CreateEmailTemplateRequest;
import in.thebotcompany.sthcrm.email.dto.EmailResponse;
import in.thebotcompany.sthcrm.email.dto.EmailTemplateResponse;
import in.thebotcompany.sthcrm.email.dto.SendEmailRequest;
import in.thebotcompany.sthcrm.email.dto.UpdateEmailTemplateRequest;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import in.thebotcompany.sthcrm.email.service.EmailService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/emails")
@PreAuthorize("isAuthenticated()")
@Tag(name = "Email", description = "Email sending, templates, and tracking")
public class EmailController {

  private final EmailService emailService;

  public EmailController(EmailService emailService) {
    this.emailService = emailService;
  }

  @PostMapping
  @Operation(summary = "Send an email to a lead")
  public ResponseEntity<EmailResponse> sendEmail(
      @Valid @RequestBody SendEmailRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.sendEmail(request, currentUserId));
  }

  @GetMapping
  @Operation(summary = "List emails with optional filters")
  public ResponseEntity<Page<EmailResponse>> listEmails(
      @RequestParam(required = false) UUID leadId,
      @RequestParam(required = false) EmailStatus status,
      @RequestParam(required = false) Instant dateFrom,
      @RequestParam(required = false) Instant dateTo,
      @PageableDefault(size = 20) Pageable pageable,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.listEmails(leadId, status, dateFrom, dateTo, pageable));
  }

  @GetMapping("/lead/{leadId}")
  @Operation(summary = "Get all emails for a specific lead")
  public ResponseEntity<List<EmailResponse>> getEmailsByLead(
      @PathVariable UUID leadId, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.getEmailsByLead(leadId));
  }

  @PostMapping("/templates")
  @Operation(summary = "Create a new email template")
  public ResponseEntity<EmailTemplateResponse> createTemplate(
      @Valid @RequestBody CreateEmailTemplateRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.createTemplate(request));
  }

  @PutMapping("/templates/{id}")
  @Operation(summary = "Update an email template")
  public ResponseEntity<EmailTemplateResponse> updateTemplate(
      @PathVariable UUID id,
      @RequestBody UpdateEmailTemplateRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.updateTemplate(id, request));
  }

  @GetMapping("/templates")
  @Operation(summary = "List all active email templates for the tenant")
  public ResponseEntity<List<EmailTemplateResponse>> listTemplates(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.listTemplates());
  }

  @GetMapping("/templates/{id}")
  @Operation(summary = "Get a single email template")
  public ResponseEntity<EmailTemplateResponse> getTemplate(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(emailService.getTemplate(id));
  }
}
