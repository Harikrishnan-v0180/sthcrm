package in.thebotcompany.sthcrm.whatsapp.controller;

import in.thebotcompany.sthcrm.whatsapp.dto.BroadcastRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.BroadcastResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.CreateCampaignRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.CreateTemplateRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageRequest;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppCampaignResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppMessageResponse;
import in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppTemplateResponse;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import in.thebotcompany.sthcrm.whatsapp.service.WhatsAppService;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/whatsapp")
@PreAuthorize("isAuthenticated()")
@Tag(name = "WhatsApp", description = "WhatsApp messaging, templates, and campaigns")
public class WhatsAppController {

  private final WhatsAppService whatsAppService;

  public WhatsAppController(WhatsAppService whatsAppService) {
    this.whatsAppService = whatsAppService;
  }

  @PostMapping("/messages")
  @Operation(summary = "Send a WhatsApp message to a lead")
  public ResponseEntity<WhatsAppMessageResponse> sendMessage(
      @Valid @RequestBody SendMessageRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.sendMessage(request, currentUserId));
  }

  @GetMapping("/messages")
  @Operation(summary = "List WhatsApp messages with optional filters")
  public ResponseEntity<Page<WhatsAppMessageResponse>> listMessages(
      @RequestParam(required = false) UUID leadId,
      @RequestParam(required = false) MessageDirection direction,
      @RequestParam(required = false) WhatsAppMessageStatus status,
      @RequestParam(required = false) Instant dateFrom,
      @RequestParam(required = false) Instant dateTo,
      @PageableDefault(size = 20) Pageable pageable,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(
        whatsAppService.listMessages(leadId, direction, status, dateFrom, dateTo, pageable));
  }

  @GetMapping("/messages/lead/{leadId}")
  @Operation(summary = "Get all WhatsApp messages for a specific lead")
  public ResponseEntity<List<WhatsAppMessageResponse>> getMessagesByLead(
      @PathVariable UUID leadId, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.getMessagesByLead(leadId));
  }

  @PostMapping("/templates")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a new WhatsApp message template")
  public ResponseEntity<WhatsAppTemplateResponse> createTemplate(
      @Valid @RequestBody CreateTemplateRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.createTemplate(request));
  }

  @GetMapping("/templates")
  @Operation(summary = "List all WhatsApp templates for the tenant")
  public ResponseEntity<List<WhatsAppTemplateResponse>> listTemplates(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.listTemplates());
  }

  @GetMapping("/conversations")
  @Operation(
      summary = "Inbox left-rail — one conversation per lead, sorted by recency")
  public ResponseEntity<
          List<in.thebotcompany.sthcrm.whatsapp.dto.WhatsAppConversationResponse>>
      listConversations(@AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.listConversations());
  }

  @org.springframework.web.bind.annotation.PutMapping("/templates/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(
      summary = "Update a WhatsApp template's body text",
      description =
          "Admin uses this to paste the real body from AiSensy so the broadcast"
              + " composer can render the right number of variable inputs.")
  public ResponseEntity<WhatsAppTemplateResponse> updateTemplate(
      @PathVariable UUID id,
      @Valid @RequestBody in.thebotcompany.sthcrm.whatsapp.dto.UpdateTemplateRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.updateTemplate(id, request));
  }

  @PostMapping("/campaigns")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Create a new WhatsApp campaign")
  public ResponseEntity<WhatsAppCampaignResponse> createCampaign(
      @Valid @RequestBody CreateCampaignRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.createCampaign(request, currentUserId));
  }

  @PostMapping("/campaigns/{id}/launch")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Launch a WhatsApp campaign")
  public ResponseEntity<WhatsAppCampaignResponse> launchCampaign(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.launchCampaign(id, currentUserId));
  }

  @GetMapping("/campaigns/{id}/stats")
  @Operation(summary = "Get campaign statistics")
  public ResponseEntity<WhatsAppCampaignResponse> getCampaignStats(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.getCampaignStats(id));
  }

  @PostMapping("/broadcasts")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(
      summary = "Fire (or schedule) a template to many leads at once",
      description =
          "If scheduledAt is null the broadcast fires immediately and the response"
              + " reflects sent/skipped/failed counts. If scheduledAt is in the future,"
              + " the broadcast is persisted with status=scheduled and a poller fires"
              + " it at that time. do_not_contact leads are always skipped.")
  public ResponseEntity<BroadcastResponse> broadcast(
      @Valid @RequestBody BroadcastRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(whatsAppService.broadcast(request, currentUserId));
  }

  @GetMapping("/broadcasts")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "List broadcasts for the current tenant (newest first)")
  public ResponseEntity<List<BroadcastResponse>> listBroadcasts() {
    return ResponseEntity.ok(whatsAppService.listBroadcasts());
  }

  @PostMapping("/broadcasts/{id}/cancel")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(
      summary = "Cancel a still-scheduled broadcast",
      description =
          "Only works while status=scheduled. Once a broadcast starts running"
              + " or completes, individual sends can't be unsent — they're"
              + " already in AiSensy's pipeline.")
  public ResponseEntity<BroadcastResponse> cancelBroadcast(@PathVariable UUID id) {
    return ResponseEntity.ok(whatsAppService.cancelBroadcast(id));
  }
}
