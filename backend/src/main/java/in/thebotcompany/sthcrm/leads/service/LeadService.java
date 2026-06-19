package in.thebotcompany.sthcrm.leads.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.audit.AuditLog;
import in.thebotcompany.sthcrm.common.audit.AuditLogRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.email.entity.Email;
import in.thebotcompany.sthcrm.email.repo.EmailRepository;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppMessageRepository;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadResponse;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateRequest;
import in.thebotcompany.sthcrm.leads.dto.CheckDuplicateResponse;
import in.thebotcompany.sthcrm.leads.dto.CreateLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadScoreResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import in.thebotcompany.sthcrm.leads.dto.LeadDetailResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadNoteRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadNoteResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadResponse;
import in.thebotcompany.sthcrm.leads.dto.TimelineEntryResponse;
import in.thebotcompany.sthcrm.leads.dto.UpdateLeadRequest;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadAssignmentHistory;
import in.thebotcompany.sthcrm.leads.entity.LeadNote;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadAssignmentHistoryRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadNoteRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadScoreRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeadService {

  private static final Logger log = LoggerFactory.getLogger(LeadService.class);

  private final LeadRepository leadRepository;
  private final LeadNoteRepository noteRepository;
  private final LeadAssignmentHistoryRepository assignmentHistoryRepository;
  private final AuditLogRepository auditLogRepository;
  private final UserRepository userRepository;
  private final LeadDisplayIdService displayIdService;
  private final ObjectMapper objectMapper;
  private final NotificationEventPublisher notificationEventPublisher;
  private final CallLogRepository callLogRepository;
  private final WhatsAppMessageRepository whatsAppMessageRepository;
  private final EmailRepository emailRepository;
  private final LeadScoringEventPublisher scoringEventPublisher;
  private final LeadScoringService scoringService;
  private final LeadScoreRepository scoreRepository;
  private final org.springframework.context.ApplicationEventPublisher workflowEvents;

  public LeadService(
      LeadRepository leadRepository,
      LeadNoteRepository noteRepository,
      LeadAssignmentHistoryRepository assignmentHistoryRepository,
      AuditLogRepository auditLogRepository,
      UserRepository userRepository,
      LeadDisplayIdService displayIdService,
      ObjectMapper objectMapper,
      NotificationEventPublisher notificationEventPublisher,
      CallLogRepository callLogRepository,
      WhatsAppMessageRepository whatsAppMessageRepository,
      EmailRepository emailRepository,
      LeadScoringEventPublisher scoringEventPublisher,
      LeadScoringService scoringService,
      LeadScoreRepository scoreRepository,
      org.springframework.context.ApplicationEventPublisher workflowEvents) {
    this.leadRepository = leadRepository;
    this.noteRepository = noteRepository;
    this.assignmentHistoryRepository = assignmentHistoryRepository;
    this.auditLogRepository = auditLogRepository;
    this.userRepository = userRepository;
    this.displayIdService = displayIdService;
    this.objectMapper = objectMapper;
    this.notificationEventPublisher = notificationEventPublisher;
    this.callLogRepository = callLogRepository;
    this.whatsAppMessageRepository = whatsAppMessageRepository;
    this.emailRepository = emailRepository;
    this.scoringEventPublisher = scoringEventPublisher;
    this.scoringService = scoringService;
    this.scoreRepository = scoreRepository;
    this.workflowEvents = workflowEvents;
  }

  @Transactional
  public LeadResponse createLead(CreateLeadRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    String normalizedPhone = normalizePhone(request.phone());
    String phoneHash = computePhoneHash(normalizedPhone);
    String displayId = displayIdService.generateDisplayId(tenantId);

    Lead lead = new Lead();
    lead.setTenantId(tenantId);
    lead.setDisplayId(displayId);
    lead.setFullName(request.fullName());
    lead.setPhone(normalizedPhone);
    lead.setPhoneHash(phoneHash);
    lead.setEmail(request.email());
    lead.setAltPhone(request.altPhone());
    lead.setProjectId(request.projectId());
    lead.setSource(request.source());
    lead.setSourceId(request.sourceId());
    lead.setCampaignId(request.campaignId());
    lead.setBudgetMin(request.budgetMin());
    lead.setBudgetMax(request.budgetMax());
    lead.setPreferredBhk(request.preferredBhk());
    lead.setPreferredFacing(request.preferredFacing());
    lead.setPossessionTimeline(request.possessionTimeline());
    lead.setCurrentStage(LeadStage.fresh);
    lead.setTemperature(request.temperature());
    lead.setNextFollowupAt(request.nextFollowupAt());
    lead.setCreatedByUserId(currentUserId);
    // Default ownership to the creator if the form didn't specify, so the lead never lands
    // unassigned (which makes it invisible to "my leads" filters).
    lead.setAssignedToUserId(
        request.assignedToUserId() != null ? request.assignedToUserId() : currentUserId);

    if (request.tags() != null) {
      lead.getTags().addAll(request.tags());
    }

    lead = leadRepository.save(lead);

    // Compute the initial score synchronously so the UI shows a number on the first refresh.
    // The async RabbitMQ event still fires for re-scoring downstream consumers (notifications).
    try {
      scoringService.calculateAndSave(lead.getId(), tenantId);
    } catch (Exception e) {
      log.warn("Initial scoring failed for lead {}: {}", lead.getId(), e.getMessage());
    }

    scoringEventPublisher.publish(
        new LeadScoringEvent(tenantId, lead.getId(), "lead_created"));

    // Fire-and-forget workflow trigger. The evaluator is @Async so this
    // doesn't add measurable latency to the create call.
    workflowEvents.publishEvent(
        in.thebotcompany.sthcrm.workflow.event.LeadCreatedWorkflowEvent.of(
            tenantId,
            lead.getId(),
            lead.getSource(),
            lead.getCurrentStage() == null ? null : lead.getCurrentStage().name(),
            lead.getBudgetMin(),
            lead.getBudgetMax(),
            lead.getTemperature() == null ? null : lead.getTemperature().name()));

    return LeadResponse.fromEntity(lead);
  }

  @Transactional(readOnly = true)
  public Page<LeadResponse> listLeads(
      LeadStage stage,
      String source,
      UUID assignedTo,
      UUID projectId,
      LeadTemperature temperature,
      Instant createdFrom,
      Instant createdTo,
      boolean archivedOnly,
      String q,
      UUID currentUserId,
      Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    UserRole role = extractRole();

    // Only the admin/audit queries support server-side search today. Other
    // role queries still receive the page un-filtered and the FE applies a
    // client-side filter (existing behaviour, no regression).
    String searchTerm = q == null ? null : q.trim();
    if (searchTerm != null && searchTerm.isEmpty()) searchTerm = null;

    Page<Lead> page;
    switch (role) {
      case SUPER_ADMIN, SALES_HEAD, AUDITOR ->
          page =
              leadRepository.findByTenantFiltered(
                  tenantId,
                  stage != null ? stage.name() : null,
                  source,
                  assignedTo,
                  projectId,
                  temperature != null ? temperature.name() : null,
                  createdFrom,
                  createdTo,
                  archivedOnly,
                  searchTerm,
                  pageable);
      case SALES_MANAGER ->
          page =
              leadRepository.findByManagerProjects(
                  tenantId,
                  currentUserId,
                  stage != null ? stage.name() : null,
                  source,
                  assignedTo,
                  projectId,
                  temperature != null ? temperature.name() : null,
                  createdFrom,
                  createdTo,
                  archivedOnly,
                  pageable);
      case TEAM_LEAD -> {
        User user =
            userRepository
                .findByIdAndTenantId(currentUserId, tenantId)
                .orElseThrow(() -> new LeadException("User not found", HttpStatus.UNAUTHORIZED));
        page =
            leadRepository.findByOwnerTeam(
                tenantId,
                user.getTeamId(),
                stage != null ? stage.name() : null,
                source,
                assignedTo,
                projectId,
                temperature != null ? temperature.name() : null,
                createdFrom,
                createdTo,
                archivedOnly,
                pageable);
      }
      case SALES_EXECUTIVE, TELE_CALLER ->
          page =
              leadRepository.findAssignedOrUnassigned(
                  tenantId,
                  currentUserId,
                  stage != null ? stage.name() : null,
                  source,
                  projectId,
                  temperature != null ? temperature.name() : null,
                  createdFrom,
                  createdTo,
                  archivedOnly,
                  pageable);
      default -> throw new LeadException("Unauthorized role", HttpStatus.FORBIDDEN);
    }
    ;

    return page.map(LeadResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public LeadDetailResponse getLead(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    verifyAccess(lead, currentUserId);

    List<LeadNoteResponse> notes =
        noteRepository.findByLeadIdAndTenantIdOrderByCreatedAtDesc(leadId, tenantId).stream()
            .map(LeadNoteResponse::fromEntity)
            .toList();

    return LeadDetailResponse.fromEntity(lead, notes);
  }

  @Transactional
  public LeadResponse updateLead(UUID leadId, UpdateLeadRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    verifyAccess(lead, currentUserId);

    if (request.fullName() != null) {
      lead.setFullName(request.fullName());
    }
    if (request.phone() != null) {
      String normalizedPhone = normalizePhone(request.phone());
      lead.setPhone(normalizedPhone);
      lead.setPhoneHash(computePhoneHash(normalizedPhone));
    }
    if (request.email() != null) {
      lead.setEmail(request.email());
    }
    if (request.altPhone() != null) {
      lead.setAltPhone(request.altPhone());
    }
    if (request.projectId() != null) {
      lead.setProjectId(request.projectId());
    }
    if (request.source() != null) {
      lead.setSource(request.source());
    }
    if (request.budgetMin() != null) {
      lead.setBudgetMin(request.budgetMin());
    }
    if (request.budgetMax() != null) {
      lead.setBudgetMax(request.budgetMax());
    }
    if (request.preferredBhk() != null) {
      lead.setPreferredBhk(request.preferredBhk());
    }
    if (request.preferredFacing() != null) {
      lead.setPreferredFacing(request.preferredFacing());
    }
    if (request.possessionTimeline() != null) {
      lead.setPossessionTimeline(request.possessionTimeline());
    }
    if (request.currentStage() != null) {
      if (request.currentStage() == LeadStage.lost
          && (request.lostReason() == null || request.lostReason().isBlank())) {
        throw new LeadException("Lost reason is required when marking lead as lost");
      }
      lead.setCurrentStage(request.currentStage());
    }
    if (request.lostReason() != null) {
      lead.setLostReason(request.lostReason());
    }
    if (request.temperature() != null) {
      lead.setTemperature(request.temperature());
    }
    if (request.nextFollowupAt() != null) {
      lead.setNextFollowupAt(request.nextFollowupAt());
    }
    if (request.tags() != null) {
      lead.getTags().clear();
      lead.getTags().addAll(request.tags());
    }
    if (request.channelPartnerId() != null) {
      lead.setChannelPartnerId(request.channelPartnerId());
    }

    lead = leadRepository.save(lead);
    return LeadResponse.fromEntity(lead);
  }

  @Transactional
  public LeadResponse archiveLead(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));
    verifyAccess(lead, currentUserId);

    if (lead.getArchivedAt() == null) {
      lead.setArchivedAt(java.time.Instant.now());
      lead = leadRepository.save(lead);
    }
    return LeadResponse.fromEntity(lead);
  }

  @Transactional
  public LeadResponse unarchiveLead(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));
    verifyAccess(lead, currentUserId);

    if (lead.getArchivedAt() != null) {
      lead.setArchivedAt(null);
      lead = leadRepository.save(lead);
    }
    return LeadResponse.fromEntity(lead);
  }

  @Transactional
  public LeadNoteResponse addNote(UUID leadId, LeadNoteRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    verifyAccess(lead, currentUserId);

    LeadNote note = new LeadNote();
    note.setLeadId(leadId);
    note.setTenantId(tenantId);
    note.setUserId(currentUserId);
    note.setNoteText(request.noteText());

    note = noteRepository.save(note);

    lead.setLastContactedAt(Instant.now());
    leadRepository.save(lead);

    scoringEventPublisher.publish(
        new LeadScoringEvent(tenantId, leadId, "note_added"));

    return LeadNoteResponse.fromEntity(note);
  }

  @Transactional(readOnly = true)
  public List<LeadScoreResponse> getScoreHistory(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));
    verifyAccess(lead, currentUserId);

    return scoreRepository.findByLeadIdOrderByCalculatedAtDesc(leadId).stream()
        .map(LeadScoreResponse::fromEntity)
        .toList();
  }

  @Transactional
  public AssignLeadResponse assignLead(UUID leadId, AssignLeadRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    userRepository
        .findByIdAndTenantId(request.assignToUserId(), tenantId)
        .orElseThrow(() -> new LeadException("Target user not found", HttpStatus.NOT_FOUND));

    UUID previousAssignee = lead.getAssignedToUserId();

    LeadAssignmentHistory history = new LeadAssignmentHistory();
    history.setLeadId(leadId);
    history.setTenantId(tenantId);
    history.setFromUserId(previousAssignee);
    history.setToUserId(request.assignToUserId());
    history.setAssignedBy(currentUserId);
    history.setReason(request.reason());
    assignmentHistoryRepository.save(history);

    Instant now = Instant.now();
    lead.setAssignedToUserId(request.assignToUserId());
    lead.setAssignedAt(now);
    lead.setAssignedByUserId(currentUserId);
    leadRepository.save(lead);

    notificationEventPublisher.publish(
        new NotificationEvent(
            tenantId,
            request.assignToUserId(),
            NotificationType.LEAD_ASSIGNED,
            "New lead assigned: " + lead.getDisplayId(),
            lead.getFullName(),
            "lead",
            leadId));

    return new AssignLeadResponse(
        leadId, lead.getDisplayId(), previousAssignee, request.assignToUserId(), now);
  }

  @Transactional(readOnly = true)
  public List<TimelineEntryResponse> getTimeline(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    verifyAccess(lead, currentUserId);

    List<TimelineEntryResponse> timeline = new ArrayList<>();

    // Notes
    noteRepository
        .findByLeadIdAndTenantIdOrderByCreatedAtDesc(leadId, tenantId)
        .forEach(
            n ->
                timeline.add(
                    new TimelineEntryResponse(
                        "note", n.getCreatedAt(), n.getUserId(), n.getNoteText(), Map.of())));

    // Assignment history
    assignmentHistoryRepository
        .findByLeadIdAndTenantIdOrderByCreatedAtDesc(leadId, tenantId)
        .forEach(
            a -> {
              Map<String, Object> details = new HashMap<>();
              details.put("fromUserId", a.getFromUserId());
              details.put("toUserId", a.getToUserId());
              if (a.getReason() != null) {
                details.put("reason", a.getReason());
              }
              timeline.add(
                  new TimelineEntryResponse(
                      "assignment",
                      a.getCreatedAt(),
                      a.getAssignedBy(),
                      "Lead reassigned",
                      details));
            });

    // Audit log stage changes
    auditLogRepository
        .findByEntityTypeAndEntityIdOrderByTimestampDesc("Lead", leadId)
        .forEach(
            a -> {
              Map<String, Object> details = parseAuditDetails(a);
              if (!details.isEmpty()) {
                timeline.add(
                    new TimelineEntryResponse(
                        "stage_change",
                        a.getTimestamp(),
                        a.getActorUserId(),
                        a.getAction() + " lead",
                        details));
              }
            });

    // Call logs
    callLogRepository
        .findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId)
        .forEach(
            c -> {
              Map<String, Object> details = new HashMap<>();
              details.put("direction", c.getDirection().name());
              details.put("status", c.getStatus().name());
              details.put("customerPhone", c.getCustomerPhone());
              if (c.getDurationSeconds() != null) {
                details.put("durationSeconds", c.getDurationSeconds());
              }
              if (c.getDisposition() != null) {
                details.put("disposition", c.getDisposition().name());
              }
              String description =
                  c.getDirection().name() + " call — " + c.getStatus().name();
              timeline.add(
                  new TimelineEntryResponse(
                      "call", c.getCreatedAt(), c.getExecutiveUserId(), description, details));
            });

    // WhatsApp messages
    whatsAppMessageRepository
        .findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId)
        .forEach(
            m -> {
              Map<String, Object> details = new HashMap<>();
              details.put("direction", m.getDirection().name());
              details.put("status", m.getStatus().name());
              details.put("messageType", m.getMessageType().name());
              details.put("customerPhone", m.getCustomerPhone());
              if (m.getContent() != null) {
                details.put(
                    "content",
                    m.getContent().length() > 100
                        ? m.getContent().substring(0, 100) + "..."
                        : m.getContent());
              }
              String description =
                  m.getDirection().name() + " WhatsApp — " + m.getStatus().name();
              timeline.add(
                  new TimelineEntryResponse(
                      "whatsapp",
                      m.getCreatedAt(),
                      m.getExecutiveUserId(),
                      description,
                      details));
            });

    // Emails
    emailRepository
        .findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId)
        .forEach(
            e -> {
              Map<String, Object> emailDetails = new HashMap<>();
              emailDetails.put("toEmail", e.getToEmail());
              emailDetails.put("subject", e.getSubject());
              emailDetails.put("status", e.getStatus().name());
              if (e.getOpenedAt() != null) {
                emailDetails.put("openedAt", e.getOpenedAt().toString());
              }
              if (e.getClickedAt() != null) {
                emailDetails.put("clickedAt", e.getClickedAt().toString());
              }
              String emailDesc =
                  "Email sent — " + e.getStatus().name() + ": " + e.getSubject();
              timeline.add(
                  new TimelineEntryResponse(
                      "email",
                      e.getCreatedAt(),
                      e.getExecutiveUserId(),
                      emailDesc,
                      emailDetails));
            });

    timeline.sort(Comparator.comparing(TimelineEntryResponse::timestamp).reversed());
    return timeline;
  }

  @Transactional(readOnly = true)
  public CheckDuplicateResponse checkDuplicate(CheckDuplicateRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    String normalizedPhone = normalizePhone(request.phone());
    String phoneHash = computePhoneHash(normalizedPhone);

    List<Lead> existing = leadRepository.findByPhoneHash(tenantId, phoneHash);
    List<LeadResponse> responses = existing.stream().map(LeadResponse::fromEntity).toList();

    return new CheckDuplicateResponse(!existing.isEmpty(), responses);
  }

  static String normalizePhone(String phone) {
    String digits = phone.replaceAll("[^0-9]", "");
    if (digits.length() == 10) {
      return "+91" + digits;
    }
    if (digits.length() == 12 && digits.startsWith("91")) {
      return "+" + digits;
    }
    if (digits.length() == 13 && digits.startsWith("91")) {
      return "+" + digits.substring(1);
    }
    return "+" + digits;
  }

  static String computePhoneHash(String normalizedPhone) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      byte[] hash = digest.digest(normalizedPhone.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash);
    } catch (NoSuchAlgorithmException e) {
      throw new RuntimeException("SHA-256 not available", e);
    }
  }

  private UserRole extractRole() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null || auth.getAuthorities() == null) {
      throw new LeadException("Unauthorized", HttpStatus.UNAUTHORIZED);
    }
    return auth.getAuthorities().stream()
        .map(GrantedAuthority::getAuthority)
        .filter(a -> a.startsWith("ROLE_"))
        .map(a -> a.substring(5))
        .map(UserRole::valueOf)
        .findFirst()
        .orElseThrow(() -> new LeadException("No role found", HttpStatus.UNAUTHORIZED));
  }

  private void verifyAccess(Lead lead, UUID currentUserId) {
    UserRole role = extractRole();
    switch (role) {
      case SUPER_ADMIN, SALES_HEAD, AUDITOR -> {
        // Full access
      }
      case SALES_EXECUTIVE, TELE_CALLER -> {
        if (lead.getAssignedToUserId() != null
            && !lead.getAssignedToUserId().equals(currentUserId)) {
          throw new LeadException("Access denied", HttpStatus.FORBIDDEN);
        }
      }
      case TEAM_LEAD -> {
        UUID tenantId = TenantContextHolder.getTenantId();
        User user =
            userRepository
                .findByIdAndTenantId(currentUserId, tenantId)
                .orElseThrow(() -> new LeadException("User not found", HttpStatus.UNAUTHORIZED));
        if (lead.getOwnerTeamId() != null && !lead.getOwnerTeamId().equals(user.getTeamId())) {
          throw new LeadException("Access denied", HttpStatus.FORBIDDEN);
        }
      }
      case SALES_MANAGER -> {
        // Access check done via project-level query; single-lead access is allowed
      }
      default -> throw new LeadException("Access denied", HttpStatus.FORBIDDEN);
    }
  }

  /**
   * Right to erasure (DPDPA 2023 §17). Irreversibly zeroes all PII on the
   * lead. The row is retained for pipeline history and analytics. Only
   * SUPER_ADMIN and SALES_HEAD can erase.
   */
  @Transactional
  public void eraseLead(UUID leadId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new LeadException("Lead not found", HttpStatus.NOT_FOUND));

    if (lead.getErasedAt() != null) {
      throw new LeadException("Lead has already been erased", HttpStatus.CONFLICT);
    }

    lead.setFullName("ERASED");
    lead.setPhone("0000000000");
    lead.setPhoneHash("ERASED");
    lead.setEmail(null);
    lead.setAltPhone(null);
    lead.setErasedAt(Instant.now());
    lead.setErasedByUserId(currentUserId);
    leadRepository.save(lead);
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> parseAuditDetails(AuditLog auditLog) {
    Map<String, Object> details = new HashMap<>();
    try {
      if (auditLog.getAfterJson() != null) {
        Map<String, Object> after =
            objectMapper.readValue(
                auditLog.getAfterJson(), new TypeReference<Map<String, Object>>() {});
        if (after.containsKey("currentStage")) {
          details.put("newStage", after.get("currentStage"));
        }
      }
      if (auditLog.getBeforeJson() != null) {
        Map<String, Object> before =
            objectMapper.readValue(
                auditLog.getBeforeJson(), new TypeReference<Map<String, Object>>() {});
        if (before.containsKey("currentStage")) {
          details.put("previousStage", before.get("currentStage"));
        }
      }
    } catch (Exception e) {
      // Silently skip malformed audit entries
    }
    return details;
  }
}
