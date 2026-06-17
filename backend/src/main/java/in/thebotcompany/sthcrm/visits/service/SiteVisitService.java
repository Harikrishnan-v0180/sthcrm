package in.thebotcompany.sthcrm.visits.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.email.service.EmailService;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import in.thebotcompany.sthcrm.leads.service.LeadScoringEventPublisher;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveRequest;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.visits.dto.CompleteSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.ConflictWarning;
import in.thebotcompany.sthcrm.visits.dto.CreateSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.RescheduleSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.dto.SiteVisitResponse;
import in.thebotcompany.sthcrm.visits.dto.UpdateSiteVisitRequest;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.SiteVisitReminder;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitReminderRepository;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SiteVisitService {

  private final SiteVisitRepository visitRepository;
  private final SiteVisitReminderRepository reminderRepository;
  private final LeadRepository leadRepository;
  private final UserRepository userRepository;
  private final ProjectRepository projectRepository;
  private final PipelineService pipelineService;
  private final NotificationEventPublisher notificationEventPublisher;
  private final LeadScoringEventPublisher scoringEventPublisher;
  private final EmailService emailService;

  private static final DateTimeFormatter VISIT_DATE_FMT =
      DateTimeFormatter.ofPattern("EEE, dd MMM yyyy").withZone(ZoneId.of("Asia/Kolkata"));
  private static final DateTimeFormatter VISIT_TIME_FMT =
      DateTimeFormatter.ofPattern("hh:mm a 'IST'").withZone(ZoneId.of("Asia/Kolkata"));

  public SiteVisitService(
      SiteVisitRepository visitRepository,
      SiteVisitReminderRepository reminderRepository,
      LeadRepository leadRepository,
      UserRepository userRepository,
      ProjectRepository projectRepository,
      PipelineService pipelineService,
      NotificationEventPublisher notificationEventPublisher,
      LeadScoringEventPublisher scoringEventPublisher,
      EmailService emailService) {
    this.visitRepository = visitRepository;
    this.reminderRepository = reminderRepository;
    this.leadRepository = leadRepository;
    this.userRepository = userRepository;
    this.projectRepository = projectRepository;
    this.pipelineService = pipelineService;
    this.notificationEventPublisher = notificationEventPublisher;
    this.scoringEventPublisher = scoringEventPublisher;
    this.emailService = emailService;
  }

  @Transactional
  public SiteVisitResponse createVisit(CreateSiteVisitRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    if (request.scheduledAt().isBefore(Instant.now())) {
      throw new VisitException("Scheduled time cannot be in the past");
    }

    Lead lead =
        leadRepository
            .findByIdAndTenantId(request.leadId(), tenantId)
            .orElseThrow(() -> new VisitException("Lead not found", HttpStatus.NOT_FOUND));

    Project project =
        projectRepository
            .findByIdAndTenantId(request.projectId(), tenantId)
            .orElseThrow(() -> new VisitException("Project not found", HttpStatus.NOT_FOUND));

    UUID executiveId =
        request.assignedExecutiveUserId() != null
            ? request.assignedExecutiveUserId()
            : currentUserId;

    userRepository
        .findByIdAndTenantId(executiveId, tenantId)
        .orElseThrow(
            () -> new VisitException("Assigned executive not found", HttpStatus.NOT_FOUND));

    SiteVisit visit = new SiteVisit();
    visit.setTenantId(tenantId);
    visit.setLeadId(request.leadId());
    visit.setProjectId(request.projectId());
    visit.setScheduledAt(request.scheduledAt());
    visit.setDurationMinutes(request.durationMinutes() != null ? request.durationMinutes() : 60);
    visit.setAssignedExecutiveUserId(executiveId);
    visit.setAssistingUserIds(request.assistingUserIds());
    visit.setTransportRequired(
        request.transportRequired() != null ? request.transportRequired() : false);
    visit.setPickupLocation(request.pickupLocation());
    visit.setPickupTime(request.pickupTime());
    visit.setAttendeesExpected(request.attendeesExpected());
    visit.setInternalNotes(request.internalNotes());

    visit = visitRepository.save(visit);

    // Move lead stage to site_visit_scheduled if currently before that stage
    if (lead.getCurrentStage().ordinal() < LeadStage.site_visit_scheduled.ordinal()) {
      pipelineService.moveStage(
          lead.getId(),
          new StageMoveRequest(LeadStage.site_visit_scheduled, "Site visit scheduled"),
          currentUserId);
    }

    // Create reminder records:
    //  - 1h-before WhatsApp pings (executive + customer)
    //  - 24h-before email reminder to the customer
    createReminder(visit.getId(), visit.getScheduledAt(), "executive", "whatsapp", Duration.ofHours(1));
    createReminder(visit.getId(), visit.getScheduledAt(), "customer", "whatsapp", Duration.ofHours(1));
    createReminder(visit.getId(), visit.getScheduledAt(), "customer", "email", Duration.ofHours(24));

    // Fire branded confirmation email immediately if lead has an email on file.
    sendVisitConfirmationEmail(tenantId, lead, project, visit, executiveId);

    // Notify assigned executive (unless self-assigned)
    if (!executiveId.equals(currentUserId)) {
      notificationEventPublisher.publish(
          new NotificationEvent(
              tenantId,
              executiveId,
              NotificationType.VISIT_SCHEDULED,
              "Site visit scheduled",
              lead.getFullName() + " — " + project.getName() + " at " + visit.getScheduledAt(),
              "site_visit",
              visit.getId()));
    }

    return toResponse(visit);
  }

  @Transactional(readOnly = true)
  public Page<SiteVisitResponse> listVisits(
      UUID projectId,
      UUID executiveId,
      VisitStatus status,
      Instant dateFrom,
      Instant dateTo,
      boolean archivedOnly,
      Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return visitRepository
        .findByTenantFiltered(
            tenantId,
            projectId,
            executiveId,
            status != null ? status.name() : null,
            dateFrom,
            dateTo,
            archivedOnly,
            pageable)
        .map(this::toResponse);
  }

  @Transactional
  public SiteVisitResponse archiveVisit(UUID visitId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));
    if (visit.getArchivedAt() == null) {
      visit.setArchivedAt(Instant.now());
      visit = visitRepository.save(visit);
    }
    return toResponse(visit);
  }

  @Transactional
  public SiteVisitResponse unarchiveVisit(UUID visitId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));
    if (visit.getArchivedAt() != null) {
      visit.setArchivedAt(null);
      visit = visitRepository.save(visit);
    }
    return toResponse(visit);
  }

  @Transactional(readOnly = true)
  public SiteVisitResponse getVisit(UUID visitId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));
    return toResponse(visit);
  }

  @Transactional(readOnly = true)
  public List<SiteVisitResponse> getVisitsByLead(UUID leadId) {
    return visitRepository.findByLeadIdAndDeletedAtIsNullOrderByScheduledAtDesc(leadId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public List<SiteVisitResponse> getVisitsForCalendar(Instant from, Instant to) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return visitRepository
        .findByTenantIdAndScheduledAtBetweenAndDeletedAtIsNull(tenantId, from, to)
        .stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional
  public SiteVisitResponse updateVisit(UUID visitId, UpdateSiteVisitRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));

    if (request.scheduledAt() != null) {
      visit.setScheduledAt(request.scheduledAt());
    }
    if (request.durationMinutes() != null) {
      visit.setDurationMinutes(request.durationMinutes());
    }
    if (request.assignedExecutiveUserId() != null) {
      visit.setAssignedExecutiveUserId(request.assignedExecutiveUserId());
    }
    if (request.assistingUserIds() != null) {
      visit.setAssistingUserIds(request.assistingUserIds());
    }
    if (request.transportRequired() != null) {
      visit.setTransportRequired(request.transportRequired());
    }
    if (request.pickupLocation() != null) {
      visit.setPickupLocation(request.pickupLocation());
    }
    if (request.pickupTime() != null) {
      visit.setPickupTime(request.pickupTime());
    }
    if (request.attendeesExpected() != null) {
      visit.setAttendeesExpected(request.attendeesExpected());
    }
    if (request.internalNotes() != null) {
      visit.setInternalNotes(request.internalNotes());
    }

    visit = visitRepository.save(visit);
    return toResponse(visit);
  }

  @Transactional
  public SiteVisitResponse completeVisit(
      UUID visitId, CompleteSiteVisitRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));

    if (visit.getStatus() == VisitStatus.done) {
      throw new VisitException("Visit is already completed");
    }

    visit.setStatus(VisitStatus.done);
    visit.setCompletedAt(Instant.now());
    visit.setAttendeesActual(request.attendeesActual());
    visit.setUnitsShown(request.unitsShown());
    visit.setCustomerFeedbackText(request.customerFeedbackText());
    visit.setCustomerRating(request.customerRating());
    visit.setOutcome(request.outcome());
    visit.setNextAction(request.nextAction());
    visit.setNextActionDate(request.nextActionDate());
    if (request.internalNotes() != null) {
      visit.setInternalNotes(request.internalNotes());
    }

    visit = visitRepository.save(visit);

    // Move lead stage to site_visited
    Lead lead = leadRepository.findByIdAndTenantId(visit.getLeadId(), tenantId).orElse(null);
    if (lead != null && lead.getCurrentStage().ordinal() < LeadStage.site_visited.ordinal()) {
      pipelineService.moveStage(
          lead.getId(),
          new StageMoveRequest(LeadStage.site_visited, "Site visit completed"),
          currentUserId);
    }

    // Notify executive about completion
    notificationEventPublisher.publish(
        new NotificationEvent(
            tenantId,
            visit.getAssignedExecutiveUserId(),
            NotificationType.VISIT_COMPLETED,
            "Site visit completed",
            "Outcome: " + (request.outcome() != null ? request.outcome().name() : "N/A"),
            "site_visit",
            visitId));

    scoringEventPublisher.publish(
        new LeadScoringEvent(tenantId, visit.getLeadId(), "visit_completed"));

    return toResponse(visit);
  }

  @Transactional
  public SiteVisitResponse markNoShow(UUID visitId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit visit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));

    visit.setStatus(VisitStatus.no_show);
    visit.setCompletedAt(Instant.now());
    visit = visitRepository.save(visit);
    return toResponse(visit);
  }

  @Transactional
  public SiteVisitResponse rescheduleVisit(
      UUID visitId, RescheduleSiteVisitRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    SiteVisit oldVisit =
        visitRepository
            .findByIdAndTenantId(visitId, tenantId)
            .orElseThrow(() -> new VisitException("Visit not found", HttpStatus.NOT_FOUND));

    if (request.newScheduledAt().isBefore(Instant.now())) {
      throw new VisitException("New scheduled time cannot be in the past");
    }

    oldVisit.setStatus(VisitStatus.rescheduled);
    visitRepository.save(oldVisit);

    SiteVisit newVisit = new SiteVisit();
    newVisit.setTenantId(tenantId);
    newVisit.setLeadId(oldVisit.getLeadId());
    newVisit.setProjectId(oldVisit.getProjectId());
    newVisit.setScheduledAt(request.newScheduledAt());
    newVisit.setDurationMinutes(oldVisit.getDurationMinutes());
    newVisit.setAssignedExecutiveUserId(oldVisit.getAssignedExecutiveUserId());
    newVisit.setAssistingUserIds(oldVisit.getAssistingUserIds());
    newVisit.setTransportRequired(oldVisit.isTransportRequired());
    newVisit.setPickupLocation(oldVisit.getPickupLocation());
    newVisit.setPickupTime(oldVisit.getPickupTime());
    newVisit.setAttendeesExpected(oldVisit.getAttendeesExpected());
    newVisit.setInternalNotes(
        request.reason() != null
            ? "Rescheduled: " + request.reason()
            : "Rescheduled from " + oldVisit.getScheduledAt());

    newVisit = visitRepository.save(newVisit);

    createReminder(newVisit.getId(), newVisit.getScheduledAt(), "executive", "whatsapp", Duration.ofHours(1));
    createReminder(newVisit.getId(), newVisit.getScheduledAt(), "customer", "whatsapp", Duration.ofHours(1));
    createReminder(newVisit.getId(), newVisit.getScheduledAt(), "customer", "email", Duration.ofHours(24));

    return toResponse(newVisit);
  }

  @Transactional(readOnly = true)
  public List<ConflictWarning> checkConflicts(
      UUID executiveId, Instant scheduledAt, int durationMinutes) {
    Instant from = scheduledAt.minus(Duration.ofMinutes(durationMinutes));
    Instant to = scheduledAt.plus(Duration.ofMinutes(durationMinutes));

    List<SiteVisit> conflicts = visitRepository.findConflicting(executiveId, from, to);

    UUID tenantId = TenantContextHolder.getTenantId();
    return conflicts.stream()
        .map(
            v -> {
              String leadName =
                  leadRepository
                      .findByIdAndTenantId(v.getLeadId(), tenantId)
                      .map(Lead::getFullName)
                      .orElse("Unknown");
              return new ConflictWarning(v.getId(), v.getScheduledAt(), leadName);
            })
        .toList();
  }

  private void createReminder(
      UUID visitId,
      Instant visitTime,
      String recipientType,
      String channel,
      Duration leadTime) {
    Instant reminderTime = visitTime.minus(leadTime);
    if (reminderTime.isBefore(Instant.now())) {
      return;
    }

    SiteVisitReminder reminder = new SiteVisitReminder();
    reminder.setSiteVisitId(visitId);
    reminder.setRecipientType(recipientType);
    reminder.setChannel(channel);
    reminder.setScheduledAt(reminderTime);
    reminderRepository.save(reminder);
  }

  private void sendVisitConfirmationEmail(
      UUID tenantId, Lead lead, Project project, SiteVisit visit, UUID executiveId) {
    if (lead.getEmail() == null || lead.getEmail().isBlank()) {
      return;
    }
    User exec = userRepository.findById(executiveId).orElse(null);

    Map<String, String> vars = new HashMap<>();
    vars.put("leadName", lead.getFullName());
    vars.put("projectName", project.getName());
    vars.put("visitDate", VISIT_DATE_FMT.format(visit.getScheduledAt()));
    vars.put("visitTime", VISIT_TIME_FMT.format(visit.getScheduledAt()));
    vars.put(
        "projectAddress",
        project.getAddress() != null
            ? project.getAddress()
            : (project.getCity() != null ? project.getCity() : ""));
    vars.put("executiveName", exec != null ? exec.getFullName() : "Our team");
    vars.put("executivePhone", exec != null && exec.getPhone() != null ? exec.getPhone() : "");

    emailService.sendTemplated(
        tenantId,
        "site_visit_confirmation",
        lead.getEmail(),
        vars,
        lead.getId(),
        executiveId);
  }

  private SiteVisitResponse toResponse(SiteVisit visit) {
    UUID tenantId = TenantContextHolder.getTenantId();

    String leadDisplayId = "";
    String leadName = "";
    Lead lead = leadRepository.findByIdAndTenantId(visit.getLeadId(), tenantId).orElse(null);
    if (lead != null) {
      leadDisplayId = lead.getDisplayId();
      leadName = lead.getFullName();
    }

    String projectName =
        projectRepository
            .findByIdAndTenantId(visit.getProjectId(), tenantId)
            .map(Project::getName)
            .orElse("");

    String executiveName =
        userRepository
            .findByIdAndTenantId(visit.getAssignedExecutiveUserId(), tenantId)
            .map(User::getFullName)
            .orElse("");

    return SiteVisitResponse.fromEntity(visit, leadDisplayId, leadName, projectName, executiveName);
  }
}
